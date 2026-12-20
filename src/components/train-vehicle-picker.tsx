import type { z } from 'zod';
import type { addition } from '@/lib/train-input';
import { type VehicleEquipment } from '@/lib/vehicle-equipment';
import { groupVehicles } from '@/lib/wagon-variants';

import { EquipmentIcons } from '@/components/equipment-icons';
import VehicleImage from '@/components/vehicle-image';
import { useState } from 'react';
export type Vehicle = VehicleEquipment & {
  id: number;
  designation: string;
  operator: string | null;
  type: string;
  wagonKind: string;
  wagonVariantId: number | null;
  hasLights: boolean | null;
  runningNumber: string | null;
  dccAddress: number | null;
  imagePath: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  manufacturer: string | null;
  catalogNumber: string | null;
};

export function TrainVehiclePicker({
  kind,
  allVehicles,
  usedIds,
  busy,
  onAdd,
}: {
  kind: string;
  allVehicles: Vehicle[];
  usedIds: Set<number>;
  busy: boolean;
  onAdd: (target: z.input<typeof addition>) => Promise<boolean>;
}) {
  const [addVehicleId, setAddVehicleId] = useState('');
  const [showAll, setShowAll] = useState(false);
  const available = allVehicles.filter((v) => showAll || v.type === 'loco' || v.wagonKind === kind);
  const [quantity, setQuantity] = useState(1);
  const [choosePieces, setChoosePieces] = useState(false);
  const [chosenIds, setChosenIds] = useState<number[]>([]);
  const groups = groupVehicles(available);
  const selected = groups.find((g) => g.key === addVehicleId);
  const freePieces = selected?.pieces.filter((p) => !usedIds.has(p.id)) ?? [];
  async function addVehicle() {
    if (!addVehicleId) return;
    if (!selected) return;
    const target =
      selected.vehicle.wagonVariantId && selected.vehicle.type === 'wagon'
        ? {
            variantId: selected.vehicle.wagonVariantId,
            quantity,
            ...(choosePieces ? { vehicleIds: chosenIds } : {}),
          }
        : { vehicleId: selected.vehicle.id };
    if (await onAdd(target)) {
      setAddVehicleId('');
      setQuantity(1);
      setChosenIds([]);
    }
  }

  return (
    <>
      <label className="flex items-center gap-2 border-t border-divider px-4 py-3 text-sm text-secondary">
        <input
          type="checkbox"
          checked={showAll}
          onChange={(e) => {
            setShowAll(e.target.checked);
            setAddVehicleId('');
          }}
        />
        Nabídnout i vozy pro {kind === 'freight' ? 'osobní' : 'nákladní'} soupravy
      </label>
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
        <select
          value={addVehicleId}
          onChange={(e) => {
            setAddVehicleId(e.target.value);
            setQuantity(1);
            setChosenIds([]);
            setChoosePieces(false);
          }}
          aria-label="Vozidlo k přidání do soupravy"
          className="min-w-0 flex-1 rounded-md border border-control px-3 py-2 text-sm focus:border-focus focus:ring-1 focus:ring-focus focus:outline-none"
        >
          <option value="">Vyberte vozidlo...</option>
          {groups.map(({ key, vehicle: v, pieces }) => (
            <option key={key} value={key} disabled={pieces.every((p) => usedIds.has(p.id))}>
              {v.operator ? `${v.operator} ` : ''}
              {v.designation} (
              {v.type === 'loco' ? 'lok' : v.wagonKind === 'freight' ? 'nákladní vůz' : 'osobní vůz'}) ·{' '}
              {pieces.filter((p) => !usedIds.has(p.id)).length}/{pieces.length} volných
              {v.type === 'wagon'
                ? ` · ${[v.manufacturer, v.catalogNumber].filter(Boolean).join(' ')} · #${v.wagonVariantId ?? v.id}`
                : ''}
              {pieces.some((p) => p.hasSpeaker) ? ' · reproduktor' : ''}
            </option>
          ))}
        </select>
        {selected?.vehicle.type === 'wagon' && (
          <label className="flex items-center gap-2 text-sm">
            Počet
            <input
              type="number"
              min={1}
              max={freePieces.length}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(Number(e.target.value))}
              className="w-20 rounded-md border border-control px-2 py-2"
            />
          </label>
        )}
        <button
          onClick={addVehicle}
          disabled={
            !addVehicleId ||
            busy ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > freePieces.length ||
            (choosePieces && chosenIds.length !== quantity)
          }
          className="ui-button ui-button-primary"
        >
          Přidat
        </button>
      </div>
      {selected?.vehicle.imagePath && (
        <div className="overflow-x-auto px-4 pb-3">
          <VehicleImage
            unoptimized
            src={selected.vehicle.imagePath}
            alt={selected.vehicle.designation}
            width={selected.vehicle.imageWidth ?? 264}
            height={selected.vehicle.imageHeight ?? 41}
            style={{
              width: (selected.vehicle.imageWidth ?? 264) * 0.75,
              height: (selected.vehicle.imageHeight ?? 41) * 0.75,
            }}
          />
        </div>
      )}
      {selected?.vehicle.type === 'wagon' && (
        <div className="px-4 pb-3 text-sm">
          {freePieces.some((p) => p.hasSpeaker) && (
            <p className="mb-2 text-xs text-accent">
              Reproduktor:{' '}
              {freePieces
                .filter((p) => p.hasSpeaker)
                .map((p) => `kus #${p.id}`)
                .join(', ')}
              . Pro jeho zařazení vyberte konkrétní kus.
            </p>
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={choosePieces}
              onChange={(e) => {
                setChoosePieces(e.target.checked);
                setChosenIds([]);
              }}
            />
            Vybrat konkrétní kusy
          </label>
          {choosePieces && (
            <ul className="mt-2 space-y-2">
              {freePieces.map((p) => (
                <li key={p.id}>
                  <label className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={chosenIds.includes(p.id)}
                      onChange={(e) =>
                        setChosenIds((ids) =>
                          e.target.checked ? [...ids, p.id] : ids.filter((id) => id !== p.id),
                        )
                      }
                    />
                    <span>
                      Kus #{p.id}
                      {p.runningNumber ? ` · ${p.runningNumber}` : ''}
                      <span className="block text-xs text-secondary">
                        <EquipmentIcons value={p} focusable={false} />
                        {p.dccAddress != null && <span className="ml-2">DCC {p.dccAddress}</span>}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
