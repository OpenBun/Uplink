export function cleanContentType(value: string) {
  const type = value.split(";")[0]?.trim().toLowerCase() ?? "";
  if (/^[\w.+-]+\/[\w.+-]+$/.test(type)) {
    return type;
  }
  return "application/octet-stream";
}
