import { getOwnerKey, isWorkspaceData, readWorkspace, saveWorkspace } from "@/app/lib/workspace-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return Response.json(await readWorkspace(getOwnerKey(request)));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load the workspace.";
    return Response.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const payload = (await request.json()) as { data?: unknown };
    if (!isWorkspaceData(payload.data)) {
      return Response.json({ error: "The workspace payload is invalid." }, { status: 400 });
    }

    const serializedSize = new TextEncoder().encode(JSON.stringify(payload.data)).byteLength;
    if (serializedSize > 5_000_000) {
      return Response.json({ error: "The workspace is too large to save." }, { status: 413 });
    }

    return Response.json(await saveWorkspace(getOwnerKey(request), payload.data));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save the workspace.";
    return Response.json({ error: message }, { status: 500 });
  }
}

