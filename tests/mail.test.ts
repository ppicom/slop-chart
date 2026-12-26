import { test } from "node:test";
import assert from "node:assert/strict";
import { mailTransport } from "../server/mail.ts";

test("mail is opt-in and must be fully configured", () => {
  assert.equal(mailTransport({}), undefined);
  assert.throws(() => mailTransport({ MAIL_FROM: "test@example.test" }));
  assert.throws(() =>
    mailTransport({
      MAIL_FROM: "test@example.test",
      SMTP_URL: "smtp://localhost",
      RESEND_API_KEY: "key",
    }),
  );
});

test("HTTPS verification mail and provider failures stay local in tests", async (t) => {
  const send = mailTransport({ MAIL_FROM: "test@example.test", RESEND_API_KEY: "fixture-key" })!;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer fixture-key");
    const { from, to, subject, text } = JSON.parse(String(init.body));
    assert.equal(from, "test@example.test");
    assert.equal(subject, "Verify your email");
    assert.match(text, /https:\/\/example\.test\/verify/);
    return new Response("{}", { status: to === "ok@example.test" ? 200 : 429 });
  });
  const deliver = (email: string) => send(email, "Verify your email", "https://example.test/verify");
  await deliver("ok@example.test");
  await assert.rejects(deliver("fail@example.test"), /429/);
});
