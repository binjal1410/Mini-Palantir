// Next may expose an internal localhost URL while the browser uses 127.0.0.1.
// Compare the browser origin with the original Host header, not that internal URL.
export function isSameOrigin(request: Request): boolean {
  try {
    const origin = new URL(request.headers.get("origin") || "");
    const host = request.headers.get("host")?.toLowerCase();
    return ["http:", "https:"].includes(origin.protocol) && origin.host.toLowerCase() === host;
  } catch { return false; }
}
