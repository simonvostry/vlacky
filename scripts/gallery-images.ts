import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import previews from '../src/lib/enhanced-vehicle-images.json';

// Derive smaller gallery copies from reviewed 4× previews, never from private masters.
export async function buildGalleryImages() {
  const directory = 'public/img/gallery';
  await mkdir(directory, { recursive: true });
  const digest = createHash('sha256');
  for (const src of new Set(Object.values(previews))) {
    const image = sharp('public' + src);
    const { width } = await image.metadata();
    const bytes = await image
      .resize(Math.round(width / 2))
      .webp({ quality: 90 })
      .toBuffer();
    digest.update(bytes);
    await writeFile(path.join(directory, path.basename(src)), bytes);
  }
  return digest.digest('hex').slice(0, 16);
}
