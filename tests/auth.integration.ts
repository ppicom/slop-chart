import http from "node:http";
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { exportJWK, exportPKCS8, generateKeyPair, SignJWT } from "jose";
import nodemailer from "nodemailer";
import { createApp } from "../server/app.ts";
import { testDatabase } from "./database.ts";

async function authServer(t: TestContext, configure: () => Promise<void>) {
  const db = await testDatabase();
  t.after(() => db.close());
  await configure();
  const server = http.createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => {
    server.close();
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = "http://127.0.0.1:" + address.port;
  server.on("request", await createApp(db.pool, origin));
  return {
    origin,
    post(path: string, body: unknown, cookie = "") {
      return fetch(origin + "/api/auth/" + path, {
        method: "POST",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
        redirect: "manual",
      });
    },
    session(cookie: string) {
      return fetch(origin + "/api/session", { headers: { cookie } }).then((r) => r.json());
    },
  };
}

function cookies(response: Response) {
  return response.headers
    .getSetCookie()
    .map((s) => s.split(";")[0])
    .join("; ");
}

test("a password change without mail invalidates the old password and rotates the current session", async (t) => {
  const { post, session } = await authServer(t, async () => {});
  const email = "profile@example.test";
  const password = "original-fixture-1";
  const newPassword = "updated-fixture-2";
  const signup = await post("sign-up/email", { name: "Riley", email, password });
  assert.equal(signup.status, 200);
  const old = cookies(signup);
  const change = await post(
    "change-password",
    {
      currentPassword: password,
      newPassword,
      revokeOtherSessions: true,
    },
    old,
  );
  assert.equal(change.status, 200);
  assert.equal((await session(old)).user, null);
  assert.equal((await session(cookies(change))).user.email, email);
  assert.equal((await post("sign-in/email", { email, password })).status, 401);
  assert.equal((await post("sign-in/email", { email, password: newPassword })).status, 200);
});

test("SMTP verification, single-use password reset and old session revocation", async (t) => {
  const mail: { to: string; text: string }[] = [];
  const { post, session, origin } = await authServer(t, async () => {
    process.env.SMTP_URL = "smtp://127.0.0.1:2525";
    process.env.MAIL_FROM = "slop@example.test";
    t.mock.method(nodemailer, "createTransport", () => ({
      sendMail: async (message: (typeof mail)[number]) => mail.push(message),
    }));
  });
  const email = "example@example.test";
  const signup = await post("sign-up/email", {
    email,
    password: "correct-fixture-1",
    name: "Robin",
    callbackURL: "/join/1234567890123456789012",
  });
  assert.equal(signup.status, 200);
  assert.equal((await signup.json()).token, null);
  assert.equal(mail[0]?.to, email);
  function lastLink() {
    const link = mail.at(-1)?.text.split("\n")[2];
    assert.ok(link?.startsWith(origin + "/api/auth/"));
    return link!;
  }
  const verify = await fetch(lastLink(), { redirect: "manual" });
  assert.equal(verify.status, 302);
  assert.ok(verify.headers.get("location")?.endsWith("/join/1234567890123456789012"));
  const old = cookies(verify);
  assert.equal((await session(old)).user.email, email);
  assert.equal((await session(old)).user.hasPassword, true);
  const request = await post("request-password-reset", { email, redirectTo: "/reset" });
  assert.equal(request.status, 200);
  assert.equal(mail.length, 2);
  const reset = await fetch(lastLink(), { redirect: "manual" });
  const token = new URL(reset.headers.get("location")!, origin).searchParams.get("token");
  assert.ok(token);
  const credentials = { token, newPassword: "updated-fixture-2" };
  assert.equal((await post("reset-password", credentials)).status, 200);
  assert.equal((await session(old)).user, null);
  assert.equal((await post("reset-password", credentials)).status, 400);
  const login = await post("sign-in/email", { email, password: credentials.newPassword });
  assert.equal((await session(cookies(login))).user.email, email);
});

// Exercise the unmodified Better Auth redirect, callback and session handling.
// Only the providers' HTTPS responses are substituted with local test fixtures.
test("Google redirect and Apple form post return to a signed-in team invitation", async (t) => {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const key = { ...(await exportJWK(publicKey)), kid: "fixture", alg: "RS256", use: "sig" };
  const client = await generateKeyPair("ES256", { extractable: true });
  const { post, session, origin } = await authServer(t, async () => {
    process.env.GOOGLE_CLIENT_ID = "google-client";
    process.env.GOOGLE_CLIENT_SECRET = "google-secret";
    process.env.APPLE_TEAM_ID = "test-team";
    process.env.APPLE_KEY_ID = "test-key";
    process.env.APPLE_CLIENT_ID = "apple-client";
    process.env.APPLE_PRIVATE_KEY = await exportPKCS8(client.privateKey);
  });
  const settings = await session("");
  assert.equal(settings.google, true);
  assert.equal(settings.apple, true);
  const localFetch = globalThis.fetch;
  const destination = "/join/1234567890123456789012";
  const tokens = new Map<string, string>();
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin === origin) return localFetch(input, init);
    if (
      ["https://www.googleapis.com/oauth2/v3/certs", "https://appleid.apple.com/auth/keys"].includes(
        url.href,
      )
    )
      return Response.json({ keys: [key] });
    const id_token = tokens.get(url.href);
    if (!id_token) throw new Error("Unexpected request from the test auth server");
    return Response.json({
      id_token,
      access_token: "test-access-token",
      token_type: "Bearer",
      expires_in: 3600,
    });
  });

  for (const provider of ["google", "apple"]) {
    const apple = provider === "apple";
    const issuer = apple ? "https://appleid.apple.com" : "https://accounts.google.com";
    const begin = await post("sign-in/social", { provider, callbackURL: destination });
    assert.equal(begin.status, 200);
    const redirect = new URL((await begin.json()).url);
    assert.equal(redirect.origin, issuer);
    const callback = origin + "/api/auth/callback/" + provider;
    assert.equal(redirect.searchParams.get("redirect_uri"), callback);
    assert.equal(redirect.searchParams.get("client_id"), provider + "-client");
    const state = redirect.searchParams.get("state");
    assert.ok(state);
    const email = provider + "@example.test";
    const idToken = await new SignJWT({
      email,
      email_verified: true,
      name: "Alex Test",
      nonce: redirect.searchParams.get("nonce") ?? undefined,
    })
      .setProtectedHeader({ alg: "RS256", kid: "fixture" })
      .setIssuer(issuer)
      .setSubject(provider + "-fixture-user")
      .setAudience(provider + "-client")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
    tokens.set(
      apple ? "https://appleid.apple.com/auth/token" : "https://oauth2.googleapis.com/token",
      idToken,
    );
    const params = new URLSearchParams({ state, code: "test-auth-code" });
    let callbackUrl = callback + "?" + params.toString();
    if (apple) {
      assert.equal(redirect.searchParams.get("response_mode"), "form_post");
      params.set("user", JSON.stringify({ name: { firstName: "Alex", lastName: "Test" } }));
      const formPost = await fetch(callback, {
        method: "POST",
        redirect: "manual",
        headers: { origin: issuer },
        body: params,
      });
      assert.equal(formPost.status, 302);
      callbackUrl = formPost.headers.get("location")!;
    }
    const finish = await fetch(callbackUrl, { headers: { cookie: cookies(begin) }, redirect: "manual" });
    assert.equal(finish.status, 302);
    assert.equal(new URL(finish.headers.get("location")!, origin).pathname, destination);
    const { user } = await session(cookies(finish));
    assert.equal(user.email, email);
    assert.equal(user.name, "Alex Test");
    assert.equal(user.hasPassword, false);
  }
});
