import { readFile } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

const FILES: Record<string, string> = {
  "export-venue-template.py": "blender/export_venue_template.py",
  "head-worker.py": "workers/head_reconstruction_worker.py",
};

export async function GET(_request: Request, context: { params: Promise<{ name: string }> }) {
  const { name } = await context.params;
  const relative = FILES[name];
  if (!relative) return new Response("not found", { status: 404 });
  const text = await readFile(path.join(process.cwd(), relative), "utf8");
  return new Response(text, {
    headers: {
      "content-type": "text/x-python; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "public, max-age=3600",
    },
  });
}
