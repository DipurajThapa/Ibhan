const DEFAULT_MAX_BYTES = 256 * 1024;

async function readText(request: Request, maxBytes: number): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    // Too much is still read to the end, but not kept: stopping early would cut
    // the connection before the visitor sees the refusal.
    if (size <= maxBytes) chunks.push(value);
  }
  return size > maxBytes ? "" : Buffer.concat(chunks).toString("utf8");
}

/**
 * Reads a request body without letting a malformed or oversized one look like a
 * server fault. Anything that is not a JSON object becomes {}, which each
 * route's own field checks then refuse as a bad request.
 */
export async function readJson(
  request: Request,
  maxBytes = DEFAULT_MAX_BYTES
): Promise<object> {
  try {
    const body: unknown = JSON.parse(await readText(request, maxBytes));
    return body && typeof body === "object" && !Array.isArray(body) ? body : {};
  } catch {
    return {};
  }
}
