// Count bytes as they arrive, before JSON parsing or allocation of a large body.
export async function readJson(request: Request, maximum: number): Promise<unknown> {
  if (Number(request.headers.get("content-length")) > maximum) throw new Error("Request is too large.");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Expected a JSON request.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) { await reader.cancel(); throw new Error("Request is too large."); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
