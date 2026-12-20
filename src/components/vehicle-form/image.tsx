import type { Fields } from './state';
export function VehicleImageFields({ form, set }: Fields) {
  return (
    <>
      <div>
        <label className="mb-1 block text-sm font-medium">Cesta k obrázku</label>
        <input
          value={form.imagePath}
          onChange={(e) => set('imagePath', e.target.value)}
          className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
          placeholder="/img/nazev.gif"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Šířka obrázku (px)</label>
          <input
            type="number"
            value={form.imageWidth || ''}
            onChange={(e) => set('imageWidth', e.target.value ? parseInt(e.target.value) : null)}
            className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Výška obrázku (px)</label>
          <input
            type="number"
            value={form.imageHeight || ''}
            onChange={(e) => set('imageHeight', e.target.value ? parseInt(e.target.value) : null)}
            className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
          />
        </div>
      </div>
    </>
  );
}
