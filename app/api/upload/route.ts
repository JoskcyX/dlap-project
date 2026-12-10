import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { mkdir, writeFile } from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import { isAdmin } from '@/lib/auth';

const TYPES: Record<string, string> = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const MAX = 200 * 1024 * 1024;

export async function POST(request: Request) {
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
    const name = `${randomUUID()}.${TYPES[file.type]}`;
    await mkdir(path.join(process.cwd(), 'uploads'), { recursive: true });
    await writeFile(path.join(process.cwd(), 'uploads', name), Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ url: `/api/media/${name}` });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
