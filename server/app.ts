import { isIP } from "node:net";
import http from "node:http";
import path from "node:path";
import express, { type ErrorRequestHandler } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { Pool } from "pg";
import { z } from "zod";
import { toNodeHandler } from "better-auth/node";
import { browserOrigins, getOrigin, makeAuth } from "./auth.ts";
import { migrate } from "./db.ts";
import { gameRouter } from "./routes.ts";
import { Problem } from "./validation.ts";

const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof Problem) return res.status(error.status).json({ message: error.message });
  if (error instanceof z.ZodError)
    return res.status(400).json({ message: "Check the values and try again." });
  if (error.status === 413) return res.status(413).json({ message: "That request is too large." });
  if (error.status === 400) return res.status(400).json({ message: "Invalid request." });
  console.error("API error", error);
  res.status(500).json({ message: "Something went wrong. Please try again." });
};

export async function createApp(pool: Pool, origin: string, dev = false) {
  const app = express();
  const setup = await makeAuth(pool, origin);
  await migrate(pool, setup.auth.options);
  app.disable("x-powered-by");
  const railway = Boolean(process.env.RAILWAY_ENVIRONMENT_ID);
  const proxyHops = z.coerce
    .number()
    .int()
    .min(0)
    .parse(process.env.TRUST_PROXY || 0);
  app.set("trust proxy", railway ? 1 : proxyHops);
  const https = origin.startsWith("https:");
  app.use(
    helmet({
      contentSecurityPolicy: dev
        ? false
        : {
            directives: {
              defaultSrc: ["'self'"],
              baseUri: ["'none'"],
              frameAncestors: ["'none'"],
              imgSrc: ["'self'", "data:"],
              fontSrc: ["'self'"],
              upgradeInsecureRequests: https ? [] : null,
            },
          },
      strictTransportSecurity: https,
      referrerPolicy: { policy: "no-referrer" },
    }),
  );

  app.get("/api/health", async (_req, res) => {
    await pool.query("SELECT 1");
    res.json({ ok: true });
  });
  if (railway) {
    // Normalize Railway's edge-supplied visitor IP for Express and Better Auth.
    app.use("/api", (req, _res, next) => {
      const ip = req.get("x-real-ip");
      if (ip && isIP(ip)) req.headers["x-forwarded-for"] = ip;
      else delete req.headers["x-forwarded-for"];
      next();
    });
  }
  app.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: 500,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      message: { message: "Too many requests. Try again in a minute." },
    }),
  );
  app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    req.headers["x-slop-client-ip"] = req.ip;
    if (Number(req.headers["content-length"]) > 64 * 1024) throw new Problem(413, "Request too large.");
    next();
  });

  // Better Auth needs the original request stream, including Apple's form POST.
  app.all(
    /^\/api\/auth\/(?:sign-up\/email|sign-in\/(?:email|social)|sign-out|get-session|callback\/(?:google|apple)|verify-email|request-password-reset|reset-password(?:\/[^/]+)?|change-password)$/,
    toNodeHandler(setup.auth),
  );
  app.get("/api/auth/error", (_req, res) => res.redirect("/?error=oauth"));

  const allowedOrigins = browserOrigins(origin);
  const game = gameRouter(pool, setup);
  app.locals.stopStreams = game.close;
  app.use(
    "/api",
    (req, _res, next) => {
      const from = req.get("origin");
      if (
        !["GET", "HEAD"].includes(req.method) &&
        (req.get("x-slop-chart") !== "1" || (from && !allowedOrigins.includes(from)))
      ) {
        throw new Problem(403, "Use the Slop Chart app to make changes.");
      }
      next();
    },
    express.json({ limit: "16kb" }),
    game.api,
  );
  app.use("/api", (_req, res) => res.status(404).json({ message: "API route not found." }));
  app.use(errorHandler);

  if (!dev) {
    const dist = path.resolve("dist");
    app.use("/assets", express.static(path.join(dist, "assets"), { immutable: true, maxAge: "1y" }));
    app.use(express.static(dist, { index: false }));
    app.get("/{*path}", (_req, res) => res.sendFile(path.join(dist, "index.html")));
  }
  return app;
}

export async function start(dev = false) {
  const origin = getOrigin();
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (!process.env.DATABASE_URL && !local) throw new Error("DATABASE_URL is required");
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || "postgres://slop:slop@localhost:5441/slop_chart",
    connectionTimeoutMillis: 10_000,
  });
  pool.on("error", (e) => console.error("Postgres connection error", e.message));
  const app = await createApp(pool, origin, dev);
  const server = http.createServer(app);
  if (dev) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: {
        middlewareMode: true,
        hmr: { server },
        fs: { deny: [".env", ".env.*", "*.{crt,pem,p8}", "**/.git/**", "**/server/**"] },
      },
    });
    app.use(vite.middlewares);
  }
  const port = Number(process.env.PORT ?? 3000);
  server.listen(port, dev ? "127.0.0.1" : "0.0.0.0", () =>
    console.log(`Slop Chart is ready at ${origin}`),
  );
  const shutdown = () => {
    app.locals.stopStreams();
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}
