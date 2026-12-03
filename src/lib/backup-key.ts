export function snapshotObjectKey(prefix: string, key: string) {
  const root = prefix.endsWith("/") ? prefix : `${prefix}/`;
  const folder = `${root}snapshots/`;
  if (!key.startsWith(folder)) {
    return null;
  }
  const name = key.slice(folder.length);
  if (!/^\d{8}T\d{6}Z\.sqlite$/.test(name)) {
    return null;
  }
  return `${folder}${name}`;
}
