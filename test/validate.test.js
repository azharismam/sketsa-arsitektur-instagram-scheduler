import test from "node:test";
import assert from "node:assert/strict";

import { validateItem } from "../src/validate.js";

test("accepts a valid feed manifest", () => {
  assert.deepEqual(validateItem({
    type: "feed",
    mediaUrl: "https://cdn.example.com/image.jpg",
    caption: "Test caption",
    scheduledDate: "2026-12-12",
  }), []);
});

test("accepts a valid reels manifest", () => {
  assert.deepEqual(validateItem({
    type: "reels",
    mediaUrl: "https://cdn.example.com/video.mp4",
    coverUrl: "https://cdn.example.com/cover.jpg",
    caption: "Test Reels",
    scheduledDate: "2026-12-12",
  }), []);
});

test("rejects unsupported media types", () => {
  const errors = validateItem({
    type: "story",
    mediaUrl: "https://cdn.example.com/image.jpg",
    caption: "Test",
    scheduledDate: "2026-12-12",
  });
  assert.ok(errors.some((error) => error.includes("type")));
});
