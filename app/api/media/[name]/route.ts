import { readFile } from 'fs/promises';
import path from 'path';

const MIME: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf' };

// Serves files uploaded during local development
export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const m = /^[a-f0-9-]{36}\.(mp4|webm|jpg|png|webp|pdf)$/.exec(name);
  if (!m) return new Response('Not found', { status: 404 });
  try {
    const data = await readFile(path.join(process.cwd(), 'uploads', name));
    const range = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') ?? '');
    const headers: Record<string, string> = { 'Content-Type': MIME[m[1]], 'Accept-Ranges': 'bytes' };
    if (!range) return new Response(new Uint8Array(data), { headers });
    const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
    headers['Content-Range'] = `bytes ${start}-${end}/${data.length}`;
    return new Response(new Uint8Array(data.subarray(start, end + 1)), { status: 206, headers });
  } catch { return new Response('Not found', { status: 404 }); }
}
