import { randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { importPKCS8, SignJWT } from "jose";
import { mailTransport } from "./mail.ts";
import type { Pool } from "pg";

export function getOrigin() {
  const { APP_URL, RAILWAY_PUBLIC_DOMAIN, PORT = 3000 } = process.env;
  const url = new URL(
    APP_URL || (RAILWAY_PUBLIC_DOMAIN ? `https://${RAILWAY_PUBLIC_DOMAIN}` : `http://localhost:${PORT}`),
  );
  if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("APP_URL must contain only the origin, e.g. https://slop.example.org");
  }
  if (url.protocol !== "https:" && !isLocal(url.origin))
    throw new Error("Set APP_URL to a public HTTPS origin");
  return url.origin;
}

function isLocal(origin: string) {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

export function browserOrigins(origin: string) {
  // Ports still have to match when a developer uses either loopback hostname.
  if (!isLocal(origin)) return [origin];
  const alias = new URL(origin);
  alias.hostname = alias.hostname === "localhost" ? "127.0.0.1" : "localhost";
  return [origin, alias.origin];
}

async function secretFor(pool: Pool, origin: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (secret || !isLocal(origin) || process.env.RAILWAY_ENVIRONMENT_ID) {
    throw new Error("Set BETTER_AUTH_SECRET to a random secret of at least 32 characters");
  }
  // Local first boot works without a .env. Keep localhost sessions across restarts.
  await pool.query(
    "CREATE TABLE IF NOT EXISTS slop_local_secret (key boolean PRIMARY KEY, value text NOT NULL)",
  );
  await pool.query("INSERT INTO slop_local_secret VALUES (TRUE, $1) ON CONFLICT DO NOTHING", [
    randomBytes(48).toString("base64url"),
  ]);
  return (await pool.query("SELECT value FROM slop_local_secret WHERE key")).rows[0].value as string;
}

async function appleProvider() {
  const {
    APPLE_CLIENT_ID: id,
    APPLE_TEAM_ID: team,
    APPLE_KEY_ID: keyId,
    APPLE_PRIVATE_KEY: pem,
  } = process.env;
  if (!id && !team && !keyId && !pem) return;
  if (!id || !team || !keyId || !pem) throw new Error("Complete the four APPLE_* settings");
  const key = await importPKCS8(pem.replace(/\\n/g, "\n"), "ES256");
  const sign = () =>
    new SignJWT({})
      .setProtectedHeader({ alg: "ES256", kid: keyId })
      .setIssuer(team)
      .setSubject(id)
      .setAudience("https://appleid.apple.com")
      .setIssuedAt()
      .setExpirationTime("30d")
      .sign(key);
  const provider = { clientId: id, clientSecret: await sign() };
  setInterval(
    async () => {
      try {
        provider.clientSecret = await sign();
      } catch {
        console.error("Could not renew Apple client secret");
      }
    },
    24 * 60 * 60 * 1000,
  ).unref();
  return provider;
}

export async function makeAuth(pool: Pool, origin: string) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;
  if (Boolean(GOOGLE_CLIENT_ID) !== Boolean(GOOGLE_CLIENT_SECRET))
    throw new Error("Complete both GOOGLE_* settings");
  const google =
    GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
      ? { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET }
      : undefined;
  const apple = await appleProvider();
  const send = mailTransport();
  const auth = betterAuth({
    appName: "Slop Chart",
    database: pool,
    baseURL: origin,
    secret: await secretFor(pool, origin),
    trustedOrigins: [...browserOrigins(origin), ...(apple ? ["https://appleid.apple.com"] : [])],
    advanced: {
      ipAddress: { ipAddressHeaders: ["x-slop-client-ip"] },
      useSecureCookies: origin.startsWith("https:"),
      cookiePrefix: "slop-chart",
    },
    account: { encryptOAuthTokens: true },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      requireEmailVerification: !!send,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: send
        ? async ({ user, url }) => send(user.email, "Reset your Slop Chart password", url)
        : undefined,
    },
    emailVerification: send
      ? {
          sendOnSignUp: true,
          sendOnSignIn: true,
          autoSignInAfterVerification: true,
          sendVerificationEmail: async ({ user, url }) =>
            send(user.email, "Verify your Slop Chart email", url),
        }
      : undefined,
    socialProviders: { ...(google ? { google } : {}), ...(apple ? { apple } : {}) },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => ({
            data: { ...user, name: user.name?.trim().slice(0, 40) || "Player" },
          }),
        },
      },
    },
    rateLimit: { enabled: true, storage: "database" },
    telemetry: { enabled: false },
  });
  return { auth, providers: { google: !!google, apple: !!apple, mail: !!send } };
}
export type AuthSetup = Awaited<ReturnType<typeof makeAuth>>;
