import { describe, expect, it } from "vitest";
import { agentFilePath, agentSubfolder, breadcrumb, folderHref, formatBytes, isReservedKey, normalizeFolderPrefix, normalizeObjectKey, resolveFolder, resolveObjectKey, safeFilename } from "./keys";

describe("object keys", () => {
  it("treats an empty prefix as the bucket root", () => {
    expect(normalizeFolderPrefix("")).toBe("");
    expect(normalizeFolderPrefix("/")).toBe("");
  });

  it("keeps a folder prefix and rejects traversal", () => {
    expect(normalizeFolderPrefix("photos")).toBe("photos/");
    expect(normalizeFolderPrefix("/photos/2024/")).toBe("photos/2024/");
    expect(normalizeFolderPrefix("photos/../secret")).toBeNull();
    expect(normalizeFolderPrefix("photos\\secret")).toBeNull();
  });

  it("hides the reserved prefix and allows a similar name", () => {
    expect(isReservedKey(".uplink")).toBe(true);
    expect(isReservedKey(".uplink/backups/latest.sqlite")).toBe(true);
    expect(isReservedKey("files/.uplink/backups/latest.sqlite", "files/")).toBe(true);
    expect(isReservedKey("files/notes.txt", "files/")).toBe(false);
    expect(normalizeObjectKey(".uplink/backups/latest.sqlite")).toBeNull();
    expect(normalizeFolderPrefix(".uplink")).toBeNull();
    expect(normalizeObjectKey("uplink-notes/readme.txt")).toBe("uplink-notes/readme.txt");
  });

  it("builds breadcrumbs and folder links", () => {
    expect(breadcrumb("photos/2024/")).toEqual([
      { name: "photos", prefix: "photos/" },
      { name: "2024", prefix: "photos/2024/" },
    ]);
    expect(folderHref({ prefix: "photos/", query: "a b" })).toBe("/files?prefix=photos%2F&q=a+b");
    expect(folderHref({})).toBe("/files");
  });

  it("keeps a sub-user inside the assigned folder", () => {
    expect(resolveFolder("clients/acme/", "")).toBe("clients/acme/");
    expect(resolveFolder("clients/acme/", "clients/acme/photos")).toBe("clients/acme/photos/");
    expect(resolveFolder("clients/acme/", "other")).toBeNull();
    expect(resolveFolder("clients/acme/", "clients/acme-evil")).toBeNull();
    expect(resolveObjectKey("clients/acme/", "clients/acme/a.txt")).toBe("clients/acme/a.txt");
    expect(resolveObjectKey("clients/acme/", "other/a.txt")).toBeNull();
  });

  it("lets an agent use a subfolder without touching the token folder", () => {
    expect(agentSubfolder("notes/", "invoices")).toBe("notes/invoices/");
    expect(agentSubfolder("notes/", "notes/invoices")).toBe("notes/invoices/");
    expect(agentSubfolder("notes/", "notes")).toBeNull();
    expect(agentSubfolder("notes/", "")).toBeNull();
    expect(agentSubfolder("notes/", "../secret")).toBeNull();
    expect(agentFilePath("notes/", "report.pdf")).toBe("notes/report.pdf");
    expect(agentFilePath("notes/", "invoices/report.pdf")).toBe("notes/invoices/report.pdf");
    expect(agentFilePath("notes/", "notes/report.pdf")).toBe("notes/report.pdf");
    expect(agentFilePath("notes/", "other/report.pdf")).toBe("notes/other/report.pdf");
    expect(agentFilePath("notes/", "../secret.txt")).toBeNull();
    expect(agentSubfolder("clients/acme/", "clients/acme")).toBeNull();
    expect(agentSubfolder("clients/acme/", "photos")).toBe("clients/acme/photos/");
  });

  it("keeps a file inside its folder", () => {
    expect(safeFilename("../secret.txt")).toBe("secret.txt");
    expect(safeFilename("..")).toBeNull();
  });

  it("formats sizes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
  });
});
