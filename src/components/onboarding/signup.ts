/* Tiny sessionStorage hand-off from /signup to onboarding (prototype only). */
const KEY = "kairos-signup";
export interface Signup { name: string; email: string; role?: "parent" | "student" }

export function saveSignup(s: Signup) {
  try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}
export function readSignup(): Signup | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Signup | null; } catch { return null; }
}
export function splitName(full: string): { first: string; last: string } {
  const p = full.trim().split(/\s+/);
  return { first: p[0] ?? "", last: p.slice(1).join(" ") };
}
