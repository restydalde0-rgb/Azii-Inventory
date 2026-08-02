export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string }> },
) {
  const { key } = await context.params;
  let bucket: R2Bucket | undefined;
  try {
    const { env } = await import("cloudflare:workers");
    bucket = (env as unknown as { PROOFS?: R2Bucket }).PROOFS;
  } catch {
    bucket = undefined;
  }

  if (bucket) {
    const object = await bucket.get(key);
    if (!object) return new Response("Proof not found.", { status: 404 });
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("etag", object.httpEtag);
    headers.set("cache-control", "private, max-age=3600");
    return new Response(object.body, { headers });
  }

  try {
    const [{ readFile }, path] = await Promise.all([import("node:fs/promises"), import("node:path")]);
    const proofDirectory = path.join(process.env.DATA_DIR || path.join(process.cwd(), ".data"), "proofs");
    const bytes = await readFile(path.join(proofDirectory, key));
    const extension = path.extname(key).toLowerCase();
    const contentType = extension === ".png" ? "image/png" : extension === ".webp" ? "image/webp" : extension === ".pdf" ? "application/pdf" : "image/jpeg";
    return new Response(new Uint8Array(bytes), { headers: { "content-type": contentType, "cache-control": "private, max-age=3600" } });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Response("Proof not found.", { status: 404 });
    return new Response("Proof storage is unavailable.", { status: 503 });
  }
}
