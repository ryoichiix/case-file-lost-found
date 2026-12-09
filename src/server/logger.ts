type Severity = "DEBUG" | "INFO" | "WARNING" | "ERROR";

/**
 * Structured JSON logs on stdout in the Google Cloud Logging format (`severity`,
 * `message`, extra fields indexed), readable in Vercel's log viewer and any log drain.
 */
function write(severity: Severity, message: string, fields: Record<string, unknown> = {}): void {
  if (process.env.NODE_ENV === "test") return;
  const entry = { severity, message, time: new Date().toISOString(), ...fields };
  const line = JSON.stringify(entry);
  if (severity === "ERROR") console.error(line);
  else console.log(line);
}

type Fields = Record<string, unknown>;

export const log = {
  info(message: string, fields?: Fields): void {
    write("INFO", message, fields);
  },
  warn(message: string, fields?: Fields): void {
    write("WARNING", message, fields);
  },
  error(message: string, fields?: Fields): void {
    write("ERROR", message, fields);
  },
};

/** Message of an unknown thrown value, safe to log. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
