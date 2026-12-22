import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { isAdmin } from '@/lib/auth';
import { audit } from '@/lib/security';

const TYPES: Record<string, string> = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const MAX = 200 * 1024 * 1024;

export async function POST(request: Request) {
  // Only accept requests that come from this website's own pages
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host || new URL(origin).host !== host) return NextResponse.json({ error: 'Request refused.' }, { status: 403 });
  if (!(await isAdmin())) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 });
  try {
    if (request.headers.get('content-type')?.includes('application/json')) {
      const body = (await request.json()) as HandleUploadBody;
      const res = await handleUpload({ body, request, onBeforeGenerateToken: async () => ({ allowedContentTypes: Object.keys(TYPES), maximumSizeInBytes: MAX, addRandomSuffix: true }) });
      return NextResponse.json(res);
    }
    // Local development only: Vercel's disk is not permanent
    if (process.env.VERCEL) throw new Error('Connect a Vercel Blob store to enable uploads.');
    const file = (await request.formData()).get('file');
    if (!(file instanceof File) || !TYPES[file.type] || file.size > MAX) throw new Error('Upload an MP4, WebM, JPG, PNG, WebP or PDF file.');
    const bytes = Buffer.from(await file.arrayBuffer());
    const head = bytes.subarray(0, 12).toString('latin1');
    const real = head.startsWith('%PDF') || head.startsWith('\xff\xd8\xff') || head.startsWith('\x89PNG') || (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') || head.slice(4, 8) === 'ftyp' || head.startsWith('\x1aE\xdf\xa3');
    if (!real) throw new Error('That file does not look like the type it claims to be.');
    await audit('upload', `${file.type}, ${Math.round(file.size / 1024)} KB`);
    const name = `${randomUUID()}.${TYPES[file.type]}`;
    await mkdir(path.join(process.cwd(), 'uploads'), { recursive: true });
    await writeFile(path.join(process.cwd(), 'uploads', name), bytes);
    return NextResponse.json({ url: `/api/media/${name}` });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
