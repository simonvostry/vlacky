import type { Fields } from './state';
export function VehicleIdentity({ form, set, setForm }: Fields) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">Označení *</label>
          <input
            required
            value={form.designation}
            onChange={(e) => set('designation', e.target.value)}
            className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
            placeholder="Amz 61, 362..."
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">Dopravce</label>
          <input
            value={form.operator}
            onChange={(e) => set('operator', e.target.value)}
            className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
            placeholder="ČD, ÖBB..."
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="vehicle-type">
            Typ *
          </label>
          <select
            id="vehicle-type"
            value={form.type === 'loco' ? 'loco' : form.wagonKind === 'freight' ? 'freight' : 'wagon'}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                type: e.target.value === 'loco' ? 'loco' : 'wagon',
                wagonKind: e.target.value === 'freight' ? 'freight' : 'passenger',
                classType: e.target.value === 'freight' ? '' : f.classType,
              }))
            }
            className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
          >
            <option value="loco">Lokomotiva</option>
            <option value="wagon">Osobní vůz</option>
            <option value="freight">Nákladní vůz</option>
          </select>
        </div>
        {!(form.type === 'wagon' && form.wagonKind === 'freight') && (
          <div>
            <label className="mb-1 block text-sm font-medium">Třída</label>
            <select
              value={form.classType}
              onChange={(e) => set('classType', e.target.value)}
              className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
            >
              <option value="">—</option>
              <option value="1">1. třída</option>
              <option value="2">2. třída</option>
              <option value="12">1. a 2. třída</option>
              <option value="restaurant">Restaurační</option>
              <option value="sleeping">Lůžkový</option>
              <option value="couchette">Lehátkový</option>
              <option value="luggage">Zavazadlový / poštovní</option>
            </select>
          </div>
        )}
      </div>
    </>
  );
}
