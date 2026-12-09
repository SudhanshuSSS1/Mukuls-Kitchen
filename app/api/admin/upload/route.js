import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/services/auth';

export async function POST(request) {
  try {
    const { adminClient, supabase } = await requireAdmin();
    const db = adminClient || supabase;
    const formData = await request.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') || 'uploads').replace(/[^a-z0-9-_]/gi, '');

    if (!file || typeof file === 'string') {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const filePath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await db.storage
      .from('kitchen-media')
      .upload(filePath, buffer, {
        contentType: file.type || 'image/jpeg',
        upsert: false,
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data: publicUrlData } = db.storage
      .from('kitchen-media')
      .getPublicUrl(filePath);

    return NextResponse.json({ url: publicUrlData.publicUrl, path: filePath });
  } catch (err) {
    const status = err.message?.includes('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Upload failed' }, { status });
  }
}
