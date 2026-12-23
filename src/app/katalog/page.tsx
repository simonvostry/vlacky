import { requireUser } from '@/lib/auth-guards';
import { db, schema } from '@/db';
import { CatalogGallery } from '@/components/katalog-gallery';
export const dynamic = 'force-dynamic';
export const unstable_dynamicStaleTime = 86400;
export default async function CatalogPage() {
  await requireUser();
  return <CatalogGallery data={await loadCatalogGallery()} />;
}
async function loadCatalogGallery() {
  return await Promise.all([
    db
      .select({
        id: schema.vehicleCatalog.id,
        type: schema.vehicleCatalog.type,
        wagonKind: schema.vehicleCatalog.wagonKind,
        operator: schema.vehicleCatalog.operator,
        designation: schema.vehicleCatalog.designation,
        fullDesignation: schema.vehicleCatalog.fullDesignation,
        code: schema.vehicleCatalog.code,
        wagonFamily: schema.vehicleCatalog.wagonFamily,
        epochs: schema.vehicleCatalog.epochs,
        imageWidth: schema.vehicleCatalog.imageWidth,
        imageHeight: schema.vehicleCatalog.imageHeight,
        imagePath: schema.vehicleCatalog.imagePath,
        classType: schema.vehicleCatalog.classType,
        maxSpeed: schema.vehicleCatalog.maxSpeed,
        unitsInService: schema.vehicleCatalog.unitsInService,
      })
      .from(schema.vehicleCatalog)
      .orderBy(schema.vehicleCatalog.wagonFamily, schema.vehicleCatalog.designation)
      .all(),
    db
      .select({
        id: schema.catalogImages.id,
        catalogId: schema.catalogImages.catalogId,
        imageWidth: schema.catalogImages.imageWidth,
        imageHeight: schema.catalogImages.imageHeight,
        imagePath: schema.catalogImages.imagePath,
        label: schema.catalogImages.label,
        epochs: schema.catalogImages.epochs,
      })
      .from(schema.catalogImages)
      .orderBy(schema.catalogImages.catalogId, schema.catalogImages.sortOrder)
      .all(),
  ]);
}
export type CatalogGalleryData = Awaited<ReturnType<typeof loadCatalogGallery>>;
