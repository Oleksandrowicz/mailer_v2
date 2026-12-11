import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimitStore } from "@/lib/rate-limit";

describe("checkRateLimit", () => {
  beforeEach(() => resetRateLimitStore());

  it("allows up to the limit within a window and then rejects", () => {
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(checkRateLimit("k", 5, 60_000, now).allowed).toBe(true);
    }
    const blocked = checkRateLimit("k", 5, 60_000, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);
  });

  it("slides: old hits expire and free capacity again", () => {
    let now = 0;
    for (let i = 0; i < 5; i += 1) checkRateLimit("k", 5, 60_000, now);
    expect(checkRateLimit("k", 5, 60_000, now).allowed).toBe(false);
    now += 60_001;
    const afterWindow = checkRateLimit("k", 5, 60_000, now);
    expect(afterWindow.allowed).toBe(true);
    expect(afterWindow.remaining).toBe(4);
  });

  it("tracks keys independently and reports remaining capacity", () => {
    expect(checkRateLimit("a", 2).remaining).toBe(1);
    expect(checkRateLimit("b", 2).remaining).toBe(1);
    expect(checkRateLimit("a", 2).remaining).toBe(0);
    expect(checkRateLimit("a", 2).allowed).toBe(false);
    expect(checkRateLimit("b", 2).allowed).toBe(true);
  });
});
