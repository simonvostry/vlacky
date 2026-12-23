'use client';

import { refreshCollection } from './overview-navigation';
import { vehicleSection } from '@/lib/vehicle-kind';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import type { WagonEditMode } from '@/lib/vehicle-edit-fields';
import {
  initialVehicle,
  vehiclePayload,
  type Vehicle,
  type CatalogReferenceOption,
} from './vehicle-form/state';
export type { CatalogReferenceOption } from './vehicle-form/state';
import { VehicleIdentity } from './vehicle-form/identity';
import { VehicleImageFields } from './vehicle-form/image';
import { VehicleCatalogFields } from './vehicle-form/catalog';
import { VehicleModelFields } from './vehicle-form/model';
import { VehiclePieceFields } from './vehicle-form/piece';
export function VehicleForm({
  vehicle,
  manufacturers = [],
  editMode,
  catalogReferences = [],
}: {
  vehicle?: Vehicle;
  manufacturers?: string[];
  editMode?: WagonEditMode;
  catalogReferences?: CatalogReferenceOption[];
}) {
  const router = useRouter();
  const [form, setForm] = useState(() => initialVehicle(vehicle));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [quantity, setQuantity] = useState(1);
  const isEdit = !!vehicle?.id;
  const mode = isEdit && vehicle?.type === 'wagon' ? (editMode ?? 'model') : undefined;
  const showModel = mode !== 'piece';
  const showPiece = mode !== 'model';
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = isEdit ? `/api/vozidla/${vehicle!.id}` : '/api/vozidla';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(vehiclePayload(form, vehicle, mode, quantity)),
      });

      if (res.ok) {
        const saved = await res.json();
        const section = vehicleSection(saved);
        router.push(`/${section}/${saved.id}`);
        refreshCollection(router);
      } else {
        setError((await res.json()).error || 'Uložení se nezdařilo.');
      }
    } catch {
      setError('Spojení se nezdařilo. Zkuste to znovu.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (
      !isEdit ||
      !showPiece ||
      !confirm(
        mode === 'piece'
          ? `Opravdu smazat kus #${vehicle?.id} včetně jeho nastavení?`
          : 'Opravdu smazat toto vozidlo?',
      )
    )
      return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/vozidla/${vehicle!.id}`, { method: 'DELETE' });
      if (!res.ok) {
        setError((await res.json()).error || 'Smazání se nezdařilo.');
        return;
      }
      router.push(`/${vehicleSection(form)}`);
      refreshCollection(router);
    } catch {
      setError('Spojení se nezdařilo. Zkuste to znovu.');
    } finally {
      setSaving(false);
    }
  }

  function set<K extends keyof Vehicle>(key: K, value: Vehicle[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const fields = { form, set, setForm };
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mode && (
        <p className="rounded-lg bg-subtle p-4 text-sm text-secondary">
          {mode === 'model'
            ? 'Společné údaje se uloží všem kusům této varianty.'
            : `Nastavení se uloží pouze kusu #${vehicle?.id}.`}
        </p>
      )}
      {showModel && (
        <>
          {form.type === 'wagon' && !isEdit && (
            <label className="block text-sm font-medium">
              Počet kusů
              <input
                type="number"
                min={1}
                max={1000}
                step={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="mt-1 block w-28 rounded-md border border-control px-3 py-2"
              />
              <span className="mt-1 block font-normal text-secondary">
                DCC a výbava se při vytvoření vyplní jen prvnímu kusu; u ostatních bude výbava nastavena na Ne
                a DCC zůstane prázdné.
              </span>
            </label>
          )}

          <VehicleIdentity {...fields} />
          <VehicleImageFields {...fields} />
          <VehicleCatalogFields
            {...fields}
            manufacturers={manufacturers}
            originalManufacturer={vehicle?.manufacturer}
            catalogReferences={catalogReferences}
            linkCatalog={mode === 'model'}
          />
          <VehicleModelFields {...fields} />
        </>
      )}
      {showPiece && <VehiclePieceFields {...fields} editingPiece={mode === 'piece'} />}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3 pt-2">
        <button type="submit" disabled={saving} className="ui-button ui-button-primary">
          {saving ? 'Ukládám...' : isEdit ? 'Uložit změny' : 'Vytvořit vozidlo'}
        </button>
        <button type="button" onClick={() => router.back()} className="ui-button ui-button-quiet">
          Zrušit
        </button>
        {isEdit && showPiece && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={saving}
            className="ui-button ui-button-danger ml-auto"
          >
            {mode === 'piece' ? 'Smazat tento kus' : 'Smazat'}
          </button>
        )}
      </div>
    </form>
  );
}
