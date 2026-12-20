import { EquipmentGlyph } from '@/components/equipment-icons';
import type { Fields } from './state';
export function VehiclePieceFields({ form, set, setForm, editingPiece }: Fields & { editingPiece: boolean }) {
  const couplerMode =
    form.magneticCouplerA && form.magneticCouplerB
      ? 'both'
      : form.magneticCouplerA || form.magneticCouplerB
        ? 'one'
        : 'none';
  return (
    <>
      {form.type === 'wagon' && !editingPiece && (
        <h2 className="pt-4 text-lg font-semibold">Konkrétní kus{form.id ? ` #${form.id}` : ''}</h2>
      )}
      <div>
        <label htmlFor="piece-dcc-address" className="mb-1 block text-sm font-medium">
          DCC adresa
        </label>
        <input
          type="number"
          min={1}
          max={10239}
          step={1}
          id="piece-dcc-address"
          value={form.dccAddress ?? ''}
          onChange={(e) => set('dccAddress', e.target.value ? parseInt(e.target.value) : null)}
          className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
          placeholder="3"
        />
      </div>

      {form.type === 'wagon' && (
        <fieldset className="grid gap-4 rounded-lg border border-divider p-4 sm:grid-cols-2">
          <legend className="px-2 text-sm font-semibold">
            Výbava konkrétního kusu{form.id ? ` #${form.id}` : ''}
          </legend>
          <div>
            <label htmlFor="magnetic-couplers" className="mb-1 block text-sm font-medium">
              <span className="inline-flex items-center gap-2">
                <EquipmentGlyph name="coupler" />
                Magnetická spřáhla
              </span>
            </label>
            <select
              id="magnetic-couplers"
              value={couplerMode}
              onChange={(e) => {
                const mode = e.target.value;
                setForm((f) => ({
                  ...f,
                  magneticCouplerA: mode === 'both' || (mode === 'one' && !f.magneticCouplerB),
                  magneticCouplerB: mode === 'both' || (mode === 'one' && !!f.magneticCouplerB),
                }));
              }}
              className="w-full rounded-md border border-control px-3 py-2 text-sm"
            >
              <option value="none">Bez magnetických spřáhel</option>
              <option value="one">Na jednom konci</option>
              <option value="both">Na obou koncích</option>
            </select>
          </div>
          {couplerMode === 'one' && (
            <div>
              <label htmlFor="magnetic-coupler-end" className="mb-1 block text-sm font-medium">
                Magnetický konec
              </label>
              <select
                id="magnetic-coupler-end"
                value={form.magneticCouplerB ? 'B' : 'A'}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    magneticCouplerA: e.target.value === 'A',
                    magneticCouplerB: e.target.value === 'B',
                  }))
                }
                className="w-full rounded-md border border-control px-3 py-2 text-sm"
              >
                <option value="A">Konec A</option>
                <option value="B">Konec B</option>
              </select>
              <p className="mt-1 text-xs text-secondary">
                A a B jsou pevné konce vozu, nezávislé na otočení v soupravě.
              </p>
            </div>
          )}
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.hasTailLights ?? false}
              onChange={(e) => set('hasTailLights', e.target.checked)}
            />
            <EquipmentGlyph name="tail" />
            Červená koncová světla
          </label>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.hasSoundDecoder ?? false}
              onChange={(e) => set('hasSoundDecoder', e.target.checked)}
            />
            <EquipmentGlyph name="decoder" />
            Zvukový dekodér
          </label>
          <label className="flex min-h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.hasSpeaker ?? false}
              onChange={(e) => set('hasSpeaker', e.target.checked)}
            />
            <EquipmentGlyph name="sound" />
            Vestavěný reproduktor
          </label>
          <div className="text-sm font-medium">
            <label htmlFor="hasLights" className="inline-flex items-center gap-2">
              <EquipmentGlyph name="lights" />
              Osvětlení vozu
            </label>
            <select
              id="hasLights"
              value={String(form.hasLights ?? false)}
              onChange={(e) => set('hasLights', e.target.value === 'true')}
              className="mt-1 block w-full rounded-md border border-control px-3 py-2"
            >
              <option value="false">Ne</option>
              <option value="true">Ano</option>
            </select>
            <p className="mt-1 text-xs font-normal text-secondary">Koncová světla evidujte zvlášť.</p>
          </div>
          <label className="text-sm font-medium sm:col-span-2">
            Číslo / označení konkrétního kusu
            <input
              value={form.runningNumber ?? ''}
              onChange={(e) => set('runningNumber', e.target.value)}
              className="mt-1 block w-full rounded-md border border-control px-3 py-2"
            />
          </label>
        </fieldset>
      )}
      <label className="flex min-h-9 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.isWeathered ?? false}
          onChange={(e) => set('isWeathered', e.target.checked)}
        />
        <EquipmentGlyph name="weather" />
        Patinováno (tento konkrétní kus)
      </label>
      <details className="text-sm text-secondary">
        <summary className="cursor-pointer">Zdroje a původní poznámky</summary>
        <textarea
          aria-label="Zdroje a původní poznámky"
          rows={5}
          maxLength={30000}
          value={form.referenceNotes ?? ''}
          onChange={(e) => set('referenceNotes', e.target.value || null)}
          className="mt-2 w-full rounded-md border border-control px-3 py-2"
        />
      </details>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.isTemplate ?? false}
          onChange={(e) => set('isTemplate', e.target.checked)}
        />
        Ukázka / předloha (vynechat z běžné synchronizace)
      </label>

      <div>
        <label className="mb-1 block text-sm font-medium">Poznámky</label>
        <textarea
          value={form.notes}
          onChange={(e) => set('notes', e.target.value)}
          rows={3}
          className="w-full rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
        />
      </div>
    </>
  );
}
