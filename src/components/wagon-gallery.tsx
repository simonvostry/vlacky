'use client';
import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { galleryDimension } from '@/lib/gallery-size';
import { CollectionFilters, type CollectionFilter } from '@/components/collection-filters';
import {
  facetOptions,
  matchesFilters,
  selectedFilters,
  vehicleFacets,
  type FilterKey,
} from '@/lib/collection-filters';
import { groupVehicles } from '@/lib/wagon-variants';
import { vehicleSection } from '@/lib/vehicle-kind';
import Image from '@/components/vehicle-image';
import { ClassBadge } from '@/components/class-badge';
import { OperatorLogo } from '@/components/operator-logo';
import Link from 'next/link';
import type { WagonGalleryData } from '@/components/wagon-collection';

const SCALE = 0.75;

export function WagonGallery({ data, kind }: { data: WagonGalleryData; kind: 'passenger' | 'freight' }) {
  const [allVehicles, catalog] = data;
  const search = Object.fromEntries(useSearchParams());
  const selected = selectedFilters(search);
  const keys: FilterKey[] = kind === 'passenger' ? ['op', 'skupina', 'rada'] : ['op', 'rada', 'epocha'];
  const { groups, facets, filters } = useMemo(() => {
    const groups = groupVehicles(allVehicles);
    const facets = groups.map((g) => vehicleFacets(g.vehicle, catalog));
    const filters = [
      { key: 'op', label: 'Dopravce', options: facetOptions(facets, 'op') },
      ...(kind === 'passenger'
        ? [
            {
              key: 'skupina' as const,
              label: 'Konstrukční skupina',
              options: facetOptions(facets, 'skupina'),
            },
          ]
        : []),
      { key: 'rada', label: 'Řada', options: facetOptions(facets, 'rada') },
      { key: 'epocha', label: 'Epocha', options: facetOptions(facets, 'epocha') },
    ] satisfies CollectionFilter[];
    return { groups, facets, filters };
  }, [allVehicles, catalog, kind]);
  const visible = groups.filter((_, index) => matchesFilters(facets[index], selected, keys));

  return (
    <div>
      <CollectionFilters count={visible.length} total={groups.length} wagons filters={filters} />
      {allVehicles.length === 0 ? (
        <p className="py-12 text-center text-secondary">
          Zatím žádné {kind === 'freight' ? 'nákladní' : 'osobní'} vozy. Přidejte první!
        </p>
      ) : visible.length === 0 ? (
        <p className="py-12 text-center text-secondary">Žádné vozy neodpovídají vybraným filtrům.</p>
      ) : (
        <div className="flex flex-wrap gap-2" style={{ overflow: 'auto' }}>
          {visible.map(({ vehicle: v, pieces, key }) => {
            const scaledW = Math.round((v.imageWidth || 264) * SCALE);
            const tileWidth = galleryDimension(scaledW, 24);
            return (
              <Link
                prefetch={false}
                key={key}
                href={`/${vehicleSection(v)}/${v.id}`}
                aria-label={`${[v.operator, v.designation].filter(Boolean).join(' ')} · ${pieces.filter((p) => !p.isTemplate).length} ks`}
                className="group flex shrink-0 flex-col justify-center rounded border border-divider px-2 py-2 transition-colors hover:bg-accent-soft"
                style={{ width: tileWidth }}
              >
                {v.imagePath ? (
                  <div className="mb-1 flex items-end justify-center">
                    <Image
                      unoptimized
                      src={v.imagePath}
                      alt={v.designation}
                      width={v.imageWidth || 264}
                      height={v.imageHeight || 41}
                      className="block shrink-0"
                      style={{
                        width: galleryDimension(scaledW),
                        height: galleryDimension(Math.round((v.imageHeight || 41) * SCALE)),
                        maxWidth: 'none',
                      }}
                    />
                  </div>
                ) : (
                  <div className="mb-1 text-center text-[10px] text-secondary">bez obrázku</div>
                )}
                <div
                  data-vehicle-label-row
                  className="flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  <span data-vehicle-label="operator" className="inline-flex">
                    <OperatorLogo operator={v.operator} height={12} />
                  </span>
                  <span data-vehicle-label="type" className="text-[12px] font-bold">
                    {v.designation}
                  </span>
                  {v.classType && (
                    <span data-vehicle-label="class" className="inline-flex">
                      <ClassBadge classType={v.classType} size="xs" short />
                    </span>
                  )}
                </div>
                <div className="mt-1 text-center text-xs tabular-nums text-secondary">
                  {pieces.filter((p) => !p.isTemplate).length} ks
                  {pieces.some((p) => p.isTemplate) ? ' · předloha' : ''}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
