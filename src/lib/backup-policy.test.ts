import { describe, expect, it } from "vitest";
import { chooseSnapshots } from "./backup-policy";

const now = Date.parse("2026-12-03T12:00:00Z");

function key(stamp: string) {
  return { key: `.uplink/backups/snapshots/${stamp}.sqlite` };
}

describe("snapshot retention", () => {
  it("keeps the newest files inside each day and drops anything older than the window", () => {
    const result = chooseSnapshots(
      [key("20261203T110000Z"), key("20261203T100000Z"), key("20261203T090000Z"), key("20261101T100000Z")],
      { retentionDays: 7, dailyLimit: 2, totalLimit: 30 },
      now,
    );
    expect(result.keep.map((item) => item.key.split("/").pop())).toEqual(["20261203T110000Z.sqlite", "20261203T100000Z.sqlite"]);
    expect(result.drop).toHaveLength(2);
  });

  it("applies the total cap after the daily cap", () => {
    const result = chooseSnapshots(
      [key("20261203T110000Z"), key("20261202T110000Z"), key("20261201T110000Z")],
      { retentionDays: 7, dailyLimit: 4, totalLimit: 2 },
      now,
    );
    expect(result.keep).toHaveLength(2);
    expect(result.drop).toHaveLength(1);
  });
});
