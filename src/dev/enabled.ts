/** The dev sandbox pages exist in development only; a production build serves a 404 unless ENABLE_DEV_TOOLS=1 is set. */
export function devToolsEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_DEV_TOOLS === "1";
}
