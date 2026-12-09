/** Shared time units and the service's display time zone (India Standard Time). */
export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export const DISPLAY_TIME_ZONE = "Asia/Kolkata";
/** IST is UTC+05:30 all year (no daylight saving). */
export const IST_OFFSET_MS = 330 * MINUTE_MS;
