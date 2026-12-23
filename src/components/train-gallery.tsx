'use client';
import { useSearchParams } from 'next/navigation';
import { memo } from 'react';
import { CollectionToolbar } from './collection-toolbar';
import type { listTrains, trainOverview, trainDecoders } from '@/lib/train-storage';
import { LocalLink } from './local-link';
import { formatTrainLength } from '@/lib/train-composition';

import { TrainDetailsPanel } from '@/components/train-details-panel';
import { TrainComposition } from '@/components/train-composition';

const Composition = memo(TrainComposition);
export function TrainGallery({
  allTrains,
  vehiclesByTrain,
  decoders,
}: {
  allTrains: Awaited<ReturnType<typeof listTrains>>;
  vehiclesByTrain: Awaited<ReturnType<typeof trainOverview>>;
  decoders: Awaited<ReturnType<typeof trainDecoders>>;
}) {
  const search = useSearchParams();
  const souprava = search.get('souprava'),
    druh = search.get('druh');
  const visibleTrains = allTrains.filter(
    (t) => !druh || !['passenger', 'freight'].includes(druh) || t.kind === druh,
  );
  const selectedTrain = visibleTrains.find((train) => String(train.id) === souprava);
  const selectedVehicles = selectedTrain ? vehiclesByTrain.get(selectedTrain.id) || [] : [];

  return (
    <div>
      <CollectionToolbar>
        <div role="group" aria-label="Druh soupravy" className="flex flex-wrap gap-1 py-2">
          {[
            ['', 'Vše'],
            ['passenger', 'Osobní'],
            ['freight', 'Nákladní'],
          ].map(([value, label]) => (
            <LocalLink
              key={value}
              href={value ? `/soupravy?druh=${value}` : '/soupravy'}
              aria-current={(druh || '') === value ? 'page' : undefined}
              className={`ui-button ${(druh || '') === value ? 'bg-selected text-foreground' : 'ui-button-quiet'}`}
            >
              {label}
            </LocalLink>
          ))}
        </div>
      </CollectionToolbar>
      <div
        className={
          selectedTrain
            ? 'grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_380px]'
            : 'min-w-0'
        }
      >
        <div className="min-w-0">
          {visibleTrains.length === 0 ? (
            <p className="py-12 text-center text-secondary">Zatím žádné vlaky. Přidejte první!</p>
          ) : (
            visibleTrains.map((train) => {
              const vehicles = vehiclesByTrain.get(train.id) || [];
              const length = formatTrainLength(vehicles.map(({ vehicle }) => vehicle.lengthOverBuffersMm));
              const selected = selectedTrain?.id === train.id;
              return (
                <div key={train.id}>
                  <div
                    data-train-scroll={train.id}
                    className={`my-1 overflow-x-auto rounded-lg transition-colors ${selected ? 'bg-muted' : 'hover:bg-subtle'}`}
                  >
                    <LocalLink
                      href={`/soupravy?souprava=${train.id}${druh ? `&druh=${druh}` : ''}`}
                      scroll={false}
                      aria-describedby={length ? `train-length-${train.id}` : undefined}
                      aria-current={selected ? 'true' : undefined}
                      aria-label={`Zobrazit soupravu ${[train.category, train.number, train.name].filter(Boolean).join(' ')}`}
                      className="block rounded-lg px-3 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                    >
                      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        {train.category && (
                          <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-bold text-secondary">
                            {train.category}
                          </span>
                        )}
                        <span className="text-sm font-bold">{train.number}</span>
                        {train.name && <span className="text-sm italic text-secondary">{train.name}</span>}
                        {train.route && <span className="text-xs text-secondary">{train.route}</span>}
                        {train.era && <span className="text-xs text-secondary">{train.era}</span>}
                        {length && (
                          <span
                            id={`train-length-${train.id}`}
                            className="ml-auto whitespace-nowrap text-sm font-medium tabular-nums text-secondary"
                            title="Součet délek modelů přes nárazníky včetně lokomotivy"
                          >
                            {length}
                          </span>
                        )}
                      </div>
                      <div className="w-max min-w-full">
                        <Composition vehicles={vehicles} showDescriptions={false} />
                      </div>
                    </LocalLink>
                  </div>
                  {selected && (
                    <div className="my-3 md:hidden">
                      <TrainDetailsPanel
                        decoders={decoders}
                        train={train}
                        vehicles={vehicles}
                        closeHref={druh ? `/soupravy?druh=${druh}` : '/soupravy'}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
        {selectedTrain && (
          <aside
            key={selectedTrain.id}
            className="sticky top-32 hidden max-h-[calc(100dvh-9rem)] min-w-0 overflow-y-auto overscroll-contain pb-1 md:block xl:top-16 xl:max-h-[calc(100dvh-5rem)]"
          >
            <TrainDetailsPanel
              decoders={decoders}
              train={selectedTrain}
              vehicles={selectedVehicles}
              closeHref={druh ? `/soupravy?druh=${druh}` : '/soupravy'}
            />
          </aside>
        )}
      </div>
    </div>
  );
}
