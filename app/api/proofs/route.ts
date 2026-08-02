export const dynamic = "force-dynamic";

const acceptedTypes = new Set(["image/png", "image/jpeg", "image/webp", "application/pdf"]);

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return Response.json({ error: "Choose a screenshot or PDF to upload." }, { status: 400 });
    }
    if (!acceptedTypes.has(file.type)) {
      return Response.json({ error: "Use a PNG, JPG, WebP, or PDF file." }, { status: 415 });
    }
    if (file.size > 10_000_000) {
      return Response.json({ error: "Proof files must be 10 MB or smaller." }, { status: 413 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-80) || "proof";
    const key = `${crypto.randomUUID()}-${safeName}`;
    const bytes = await file.arrayBuffer();
    let bucket: R2Bucket | undefined;
    try {
      const { env } = await import("cloudflare:workers");
      bucket = (env as unknown as { PROOFS?: R2Bucket }).PROOFS;
    } catch {
      bucket = undefined;
    }

    if (bucket) {
      await bucket.put(key, bytes, {
        httpMetadata: { contentType: file.type },
        customMetadata: { originalName: file.name },
      });
    } else {
      const [{ mkdir, writeFile }, path] = await Promise.all([import("node:fs/promises"), import("node:path")]);
      const proofDirectory = path.join(process.env.DATA_DIR || path.join(process.cwd(), ".data"), "proofs");
      await mkdir(proofDirectory, { recursive: true });
      await writeFile(path.join(proofDirectory, key), new Uint8Array(bytes));
    }

    return Response.json({ name: file.name, url: `/api/proofs/${encodeURIComponent(key)}` }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to upload proof.";
    return Response.json({ error: message }, { status: 500 });
  }
}
