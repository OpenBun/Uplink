import { describe, expect, it } from "vitest";
import { snapshotObjectKey } from "./backup-key";

describe("snapshot keys", () => {
  it("accepts a snapshot name and rejects anything else", () => {
    const prefix = ".uplink/backups/";
    expect(snapshotObjectKey(prefix, ".uplink/backups/snapshots/20261203T100123Z.sqlite")).toBe(
      ".uplink/backups/snapshots/20261203T100123Z.sqlite",
    );
    expect(snapshotObjectKey(prefix, ".uplink/backups/latest.sqlite")).toBeNull();
    expect(snapshotObjectKey(prefix, ".uplink/backups/snapshots/../latest.sqlite")).toBeNull();
  });
});
