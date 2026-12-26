import { test } from "node:test";
import assert from "node:assert/strict";
import { inviteFile } from "../client/calendar.ts";

test("calendar invitation is UTC, one hour long, folded as UTF-8 and safe for free text", () => {
  const text = inviteFile({ id: "alpha", name: "Café, inc." }, 4, {
    date: "2027-01-02T23:30:00.000Z",
    details: "Lunch; check in\r\nBring a cup, please! " + "☕".repeat(90),
    url: "https://example.test/meet?label=quick%20lunch",
  });
  for (const line of text.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75);
  const event = text.replaceAll("\r\n ", "").split("\r\n");
  assert.ok(event.includes("DTSTART:20270102T233000Z"));
  assert.ok(event.includes("DTEND:20270103T003000Z"));
  assert.ok(event.includes("SUMMARY:Café\\, inc. · Round 4 treat"));
  assert.ok(event.includes("URL:https://example.test/meet?label=quick%20lunch"));
  assert.ok(
    event.includes(
      "DESCRIPTION:Lunch\\; check in\\nBring a cup\\, please! " +
        "☕".repeat(90) +
        "\\nhttps://example.test/meet?label=quick%20lunch",
    ),
  );
});
