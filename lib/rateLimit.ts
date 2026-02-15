/**
 * Simple sliding-window rate limiter keyed by IP.
 * Runs entirely in-memory — no external dependencies.
 */

interface WindowEntry {
  timestamps: number[];
}

const windows = new Map<string, WindowEntry>();

const WINDOW_MS = 60 * 1000;  // 1 minute
const MAX_REQUESTS = 20;       // per window

/** Returns { allowed: true } or { allowed: false, retryAfterMs }. */
export function checkRateLimit(ip: string): {
  allowed: boolean;
  retryAfterMs?: number;
} {
  const now = Date.now();
  const cutoff = now - WINDOW_MS;

  let entry = windows.get(ip);
  if (!entry) {
    entry = { timestamps: [] };
    windows.set(ip, entry);
  }

  // Drop timestamps outside the window
  entry.timestamps = entry.timestamps.filter((t) => t > cutoff);

  if (entry.timestamps.length >= MAX_REQUESTS) {
    const oldest = entry.timestamps[0];
    return { allowed: false, retryAfterMs: oldest + WINDOW_MS - now };
  }

  entry.timestamps.push(now);
  return { allowed: true };
}
