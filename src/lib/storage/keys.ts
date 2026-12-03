const RESERVED_ROOT = ".uplink";

export function isReservedKey(key: string, core = "") {
  const trimmed = key.replace(/^\/+/, "");
  const bare = trimmed.replace(/\/+$/, "");
  const reserved = `${core}${RESERVED_ROOT}`.replace(/\/+$/, "");
  return bare === reserved || bare.startsWith(`${reserved}/`);
}

export function normalizeFolderPrefix(input: string) {
  return normalizePath(input, true);
}

export function normalizeObjectKey(input: string) {
  const key = normalizePath(input, false);
  if (!key) {
    return null;
  }
  return key;
}

function normalizePath(input: string, directory: boolean) {
  const text = input.trim().replace(/^\/+/, "");
  if (text.includes("\\") || text.includes("\0")) {
    return null;
  }
  if (!text) {
    return directory ? "" : null;
  }
  const endsWithSlash = text.endsWith("/");
  const segments = text.split("/").filter((segment, index, all) => {
    return !(segment === "" && index === all.length - 1);
  });
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    return null;
  }
  const joined = segments.join("/");
  const key = directory || endsWithSlash ? `${joined}/` : joined;
  if (isReservedKey(key)) {
    return null;
  }
  return key;
}

export function resolveFolder(root: string, requested: string) {
  const prefix = normalizeFolderPrefix(requested);
  if (prefix === null) {
    return null;
  }
  if (!root) {
    return prefix;
  }
  if (!prefix || prefix.startsWith(root)) {
    return prefix || root;
  }
  return null;
}

export function resolveObjectKey(root: string, requested: string) {
  const key = normalizeObjectKey(requested);
  if (!key || (root && !withinPrefix(key, root))) {
    return null;
  }
  return key;
}

export function agentFilePath(base: string, requested: string) {
  const key = agentTarget(base, requested, false);
  if (!key || key.endsWith("/")) {
    return null;
  }
  return key;
}

export function agentSubfolder(base: string, requested: string) {
  const folder = agentTarget(base, requested, true);
  if (!folder || folder === base) {
    return null;
  }
  return folder;
}

function agentTarget(base: string, requested: string, directory: boolean) {
  if (!base.endsWith("/")) {
    return null;
  }
  const text = requested.trim().replace(/^\/+/, "").replace(/\/+$/, "");
  if (!text || text.length > 500 || text.split("/").length > 20 || text === base.slice(0, -1)) {
    return null;
  }
  const source = text.startsWith(base) ? text : `${base}${text}`;
  const key = directory ? normalizeFolderPrefix(source) : normalizeObjectKey(source);
  if (!key || !withinPrefix(key, base)) {
    return null;
  }
  return key;
}

export function withinPrefix(key: string, prefix: string) {
  if (isReservedKey(key)) {
    return false;
  }
  if (!prefix) {
    return true;
  }
  return key.startsWith(prefix);
}

export function safeFilename(name: string) {
  const base = name.split(/[/\\]/).pop()?.replaceAll("\0", "").trim() ?? "";
  if (!base || base === "." || base === ".." || base.length > 180) {
    return null;
  }
  return base;
}

export function childName(prefix: string, full: string) {
  return full.slice(prefix.length).replace(/\/$/, "");
}

export function breadcrumb(prefix: string) {
  const parts = prefix.replace(/\/$/, "").split("/").filter(Boolean);
  const crumbs: { name: string; prefix: string }[] = [];
  let current = "";
  for (const part of parts) {
    current = `${current}${part}/`;
    crumbs.push({ name: part, prefix: current });
  }
  return crumbs;
}

export function folderHref(input: { prefix?: string; query?: string; cursor?: string; notice?: string; stack?: string[] }) {
  const params = new URLSearchParams();
  if (input.prefix) {
    params.set("prefix", input.prefix);
  }
  if (input.query) {
    params.set("q", input.query);
  }
  if (input.cursor) {
    params.set("cursor", input.cursor);
  }
  for (const item of input.stack ?? []) {
    if (item) {
      params.append("p", item);
    }
  }
  if (input.notice) {
    params.set("notice", input.notice);
  }
  const text = params.toString();
  return text ? `/files?${text}` : "/files";
}

export function formatBytes(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let value = size / 1024;
  let unit = units[0];
  for (const next of units) {
    unit = next;
    if (value < 1024 || next === "TB") {
      break;
    }
    value /= 1024;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${unit}`;
}
