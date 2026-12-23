import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import previews from '../src/lib/enhanced-vehicle-images.json';

// Derive smaller gallery copies from reviewed 4× previews, never from private masters.
export async function buildGalleryImages() {
  const directory = 'public/img/gallery';
  await mkdir(directory, { recursive: true });
  for (const src of new Set(Object.values(previews))) {
    const image = sharp('public' + src);
    const { width } = await image.metadata();
    const bytes = await image
      .resize(Math.round(width / 2))
      .webp({ quality: 90 })
      .toBuffer();
    await writeFile(path.join(directory, path.basename(src)), bytes);
  }
  return imageVersions('public/img');
}

export async function imageVersions(root: string) {
  const versions: Record<string, string> = {};
  const files = await readdir(root, { recursive: true, withFileTypes: true });
  for (const file of files) {
    if (!file.isFile() || !/\.(webp|gif|png|jpe?g|svg)$/i.test(file.name)) continue;
    const filename = path.join(file.parentPath, file.name);
    const url = '/img/' + path.relative(root, filename).split(path.sep).join('/');
    versions[url] = createHash('sha256')
      .update(await readFile(filename))
      .digest('hex')
      .slice(0, 16);
  }
  return versions;
}
