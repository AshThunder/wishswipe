import { describe, expect, it } from "vitest";
import {
  formatXlm,
  isExpired,
  percentFunded,
  remainingStroops,
  shortAddress,
  timeRemainingLabel,
  xlmToStroops,
} from "../src/lib/types";

describe("WishSwipe money & progress helpers", () => {
  it("converts valid XLM strings to stroops and rejects invalid inputs", () => {
    expect(xlmToStroops("10")).toBe(100_000_000n);
    expect(xlmToStroops("0.5")).toBe(5_000_000n);
    expect(xlmToStroops("12.3456789")).toBe(123_456_789n);
    expect(xlmToStroops("0")).toBeNull();
    expect(xlmToStroops("-5")).toBeNull();
    expect(xlmToStroops("abc")).toBeNull();
    expect(xlmToStroops("1.12345678")).toBeNull();
  });

  it("formats stroops cleanly", () => {
    expect(formatXlm(500_000_000n)).toBe("50 XLM");
    expect(formatXlm(125_000_000n)).toBe("12.5 XLM");
    expect(formatXlm(12_500_000n)).toBe("1.25 XLM");
  });

  it("computes percent funded and remaining cap accurately", () => {
    const partial = { fundedStroops: 300_000_000n, priceStroops: 500_000_000n };
    expect(percentFunded(partial)).toBe(60);
    expect(remainingStroops(partial)).toBe(200_000_000n);

    const full = { fundedStroops: 500_000_000n, priceStroops: 500_000_000n };
    expect(percentFunded(full)).toBe(100);
    expect(remainingStroops(full)).toBe(0n);
  });

  it("handles deadline checks and labels", () => {
    expect(isExpired({ deadline: 1000 }, 1001)).toBe(true);
    expect(isExpired({ deadline: 1000 }, 1000)).toBe(false);
    expect(timeRemainingLabel(1000, 1050)).toBe("Deadline passed");
    expect(timeRemainingLabel(1000 + 86_400 * 3, 1000)).toBe("3 days left");
    expect(timeRemainingLabel(1000 + 7_200, 1000)).toBe("2 hours left");
  });

  it("shortens Stellar addresses", () => {
    expect(shortAddress("CAM2BO3EIVJVMDIZYXFQYLOPQTG5FXHRMDSEZG5J2E7ZRKOHA65BYPKO")).toBe(
      "CAM2B…BYPKO"
    );
  });
});
