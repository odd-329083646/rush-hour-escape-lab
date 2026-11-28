import { describe, expect, it } from "vitest";
import { calculateStars } from "./game";

describe("victory stars", () => {
  it("awards one star instead of zero when the winning move exceeds the move limit", () => {
    expect(calculateStars(16, 9, 0)).toBe(1);
  });

  it("keeps every victory rating within the one-to-three-star range", () => {
    for (const bumps of [0, 1, 2, 3]) {
      for (const moves of [9, 10, 12, 15, 16, 100]) {
        expect(calculateStars(moves, 9, bumps)).toBeGreaterThanOrEqual(1);
        expect(calculateStars(moves, 9, bumps)).toBeLessThanOrEqual(3);
      }
    }
  });
});
