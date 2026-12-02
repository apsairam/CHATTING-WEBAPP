/**
 * Resolve a file in /public against Vite's base URL.
 *
 * With `base: "./"` this keeps the build portable: it works at a domain root
 * (Netlify, Cloudflare Pages) and under a project path (GitHub Pages).
 */
const BASE = import.meta.env.BASE_URL || "/";

export function asset(path = "") {
  const clean = String(path).replace(/^\/+/, "");
  return `${BASE}${clean}`;
}
