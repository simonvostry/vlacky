import { galleryColumns } from '@/lib/gallery-columns';
import { requireUser } from '@/lib/auth-guards';
import { db, schema } from '@/db';
import { eq } from 'drizzle-orm';
import { LocomotiveGallery } from '@/components/lokomotivy-gallery';
export const dynamic = 'force-dynamic';
export const unstable_dynamicStaleTime = 3600;
export default async function LokomotivyPage() {
  await requireUser();
  return <LocomotiveGallery data={await loadLocomotiveGallery()} />;
}
async function loadLocomotiveGallery() {
  return await db
    .select(galleryColumns)
    .from(schema.vehicles)
    .where(eq(schema.vehicles.type, 'loco'))
    .orderBy(schema.vehicles.designation)
    .all();
}
export type LocomotiveGalleryData = Awaited<ReturnType<typeof loadLocomotiveGallery>>;
