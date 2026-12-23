import { galleryColumns } from '@/lib/gallery-columns';
import { requireUser } from '@/lib/auth-guards';
import { db, schema } from '@/db';
import { and, eq } from 'drizzle-orm';
import { WagonGallery } from '@/components/wagon-gallery';
export async function WagonCollection({ kind }: { kind: 'passenger' | 'freight' }) {
  await requireUser();
  return <WagonGallery kind={kind} data={await loadWagonGallery(kind)} />;
}
async function loadWagonGallery(kind: 'passenger' | 'freight') {
  return await Promise.all([
    db
      .select({
        ...galleryColumns,
        wagonKind: schema.vehicles.wagonKind,
        catalogId: schema.vehicles.catalogId,
        wagonVariantId: schema.vehicles.wagonVariantId,
        isTemplate: schema.vehicles.isTemplate,
        classType: schema.vehicles.classType,
      })
      .from(schema.vehicles)
      .where(and(eq(schema.vehicles.type, 'wagon'), eq(schema.vehicles.wagonKind, kind)))
      .orderBy(schema.vehicles.designation)
      .all(),
    kind === 'passenger'
      ? db
          .select({
            id: schema.vehicleCatalog.id,
            designation: schema.vehicleCatalog.designation,
            code: schema.vehicleCatalog.code,
            operator: schema.vehicleCatalog.operator,
            wagonFamily: schema.vehicleCatalog.wagonFamily,
          })
          .from(schema.vehicleCatalog)
          .where(eq(schema.vehicleCatalog.type, 'wagon'))
          .all()
      : [],
  ]);
}
export type WagonGalleryData = Awaited<ReturnType<typeof loadWagonGallery>>;
