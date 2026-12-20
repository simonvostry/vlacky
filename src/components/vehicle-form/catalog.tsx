import { FilterDropdown } from '@/components/filter-dropdown';
import Link from 'next/link';
import { manufacturerKey, manufacturerName, manufacturerOptions } from '@/lib/model-manufacturers';
import { useState } from 'react';
import type { CatalogReferenceOption, Fields } from './state';
export function VehicleCatalogFields({
  form,
  set,
  setForm,
  manufacturers,
  originalManufacturer,
  catalogReferences,
  linkCatalog,
}: Fields & {
  manufacturers: string[];
  originalManufacturer?: string;
  catalogReferences: CatalogReferenceOption[];
  linkCatalog: boolean;
}) {
  const [customManufacturer, setCustomManufacturer] = useState(false);
  const manufacturerChoices = manufacturerOptions([...manufacturers, originalManufacturer ?? null]);
  const selectedManufacturer =
    manufacturerChoices.find((name) => manufacturerKey(name) === manufacturerKey(form.manufacturer)) ??
    manufacturerName(form.manufacturer);
  const catalogReference = catalogReferences.find((c) => c.id === form.catalogId);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="model-manufacturer" className="mb-1 block text-sm font-medium">
            Výrobce
          </label>
          <select
            id="model-manufacturer"
            value={customManufacturer ? '__custom__' : selectedManufacturer}
            onChange={(e) => {
              const custom = e.target.value === '__custom__';
              setCustomManufacturer(custom);
              set('manufacturer', custom ? '' : e.target.value);
            }}
            className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
          >
            <option value="">Nevyplněno</option>
            {manufacturerChoices.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            <option value="__custom__">Jiný výrobce…</option>
          </select>
          {customManufacturer && (
            <div className="mt-2">
              <label htmlFor="custom-manufacturer" className="mb-1 block text-sm font-medium">
                Název výrobce
              </label>
              <input
                id="custom-manufacturer"
                required
                value={form.manufacturer}
                onChange={(e) => set('manufacturer', e.target.value)}
                className="w-full rounded-md border border-control px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Katalogové číslo</label>
          <input
            value={form.catalogNumber}
            onChange={(e) => set('catalogNumber', e.target.value)}
            className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
            placeholder="73219"
          />
        </div>
      </div>

      {linkCatalog && (
        <fieldset className="min-w-0 space-y-3 rounded-lg border border-divider p-4">
          <legend className="px-2 text-sm font-semibold">Odkaz na katalog</legend>
          <FilterDropdown
            label="Katalogová předloha"
            emptyLabel="Bez katalogové předlohy"
            value={form.catalogId ? String(form.catalogId) : ''}
            options={catalogReferences.map((c) => ({ value: String(c.id), label: c.label }))}
            onChange={(value) =>
              setForm((f) => ({ ...f, catalogId: value ? Number(value) : null, catalogImageId: null }))
            }
          />
          {catalogReference && (
            <>
              <FilterDropdown
                label="Katalogová barevná varianta"
                emptyLabel="Bez konkrétní barevné varianty"
                value={form.catalogImageId ? String(form.catalogImageId) : ''}
                options={catalogReference.images.map((i) => ({ value: String(i.id), label: i.label }))}
                onChange={(value) => set('catalogImageId', value ? Number(value) : null)}
              />
              <Link
                href={`/katalog/${catalogReference.id}`}
                className="inline-block text-sm text-accent underline"
              >
                Otevřít katalogovou předlohu
              </Link>
            </>
          )}
          <p className="text-xs text-secondary">Změna odkazu nepřepisuje obrázek ani další údaje modelu.</p>
        </fieldset>
      )}
    </>
  );
}
