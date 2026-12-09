"use client";

import { useSyncExternalStore } from "react";

const subscribeNever = () => () => undefined;

/**
 * Read a browser-only value (such as web storage) without a hydration mismatch: the
 * server render uses `serverValue`, the client reads the real value. `read` must return
 * a stable primitive so React can compare snapshots.
 */
export function useBrowserValue<T extends string | null>(read: () => T, serverValue: T): T {
  return useSyncExternalStore(subscribeNever, read, () => serverValue);
}
