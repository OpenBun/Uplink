export function copyText(value: string) {
  if (window.isSecureContext && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(value).catch(() => copyWithEvent(value));
  }
  return copyWithEvent(value);
}

function copyWithEvent(value: string) {
  let heard = false;
  const handler = (event: ClipboardEvent) => {
    event.clipboardData?.setData("text/plain", value);
    event.preventDefault();
    heard = true;
  };
  document.addEventListener("copy", handler);
  const ok = document.execCommand("copy");
  document.removeEventListener("copy", handler);
  if (!ok && !heard) {
    return Promise.reject(new Error("Could not copy."));
  }
  return Promise.resolve();
}
