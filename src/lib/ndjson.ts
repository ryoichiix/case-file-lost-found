/** Split a growing NDJSON buffer into complete parsed lines plus the unfinished remainder. */
export function drainLines(buffer: string): { lines: unknown[]; rest: string } {
  const parts = buffer.split("\n");
  const rest = parts.pop() ?? "";
  const lines: unknown[] = [];
  for (const part of parts) {
    if (!part.trim()) continue;
    try {
      lines.push(JSON.parse(part));
    } catch {
      // A malformed line is skipped rather than aborting the whole stream.
    }
  }
  return { lines, rest };
}

/** Read an NDJSON response body, calling `onLine` for each parsed object. */
export async function readNdjson(
  body: ReadableStream<Uint8Array>,
  onLine: (line: unknown) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const { lines, rest } = drainLines(buffer);
    buffer = rest;
    lines.forEach(onLine);
  }
  drainLines(`${buffer}\n`).lines.forEach(onLine);
}
