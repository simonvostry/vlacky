'use client';
import { refreshCollection } from './overview-navigation';
import type { TrainDecoder } from '@/lib/decoder-records';
import { TrainVehiclePicker, type Vehicle } from './train-vehicle-picker';
import { WagonSpeakerSummary } from './wagon-speaker-summary';
import { EquipmentIcons } from '@/components/equipment-icons';
import { vehicleSection } from '@/lib/vehicle-kind';
import { useRouter } from 'next/navigation';
import { ArrowUpIcon, ArrowDownIcon, XMarkIcon } from '@heroicons/react/20/solid';
import { useState } from 'react';
import Link from 'next/link';

type TrainVehicleRow = {
  id: number;
  position: number;
  vehicleId: number;
  designation: string;
  operator: string | null;
  vehicleType: string;
  wagonKind: string;
  classType: string | null;
  dccAddresses: string;
  notes: string | null;
};

type Props = {
  trainId: number;
  kind: string;
  trainVehicles: TrainVehicleRow[];
  allVehicles: Vehicle[];
  decoders: TrainDecoder[];
};

export function TrainVehicleManager({ trainId, kind, trainVehicles, allVehicles, decoders }: Props) {
  const router = useRouter();
  const byId = new Map(allVehicles.map((v) => [v.id, v]));
  const byVehicle = new Map<number, TrainDecoder[]>();
  for (const d of decoders) {
    const list = byVehicle.get(d.vehicleId) ?? [];
    list.push(d);
    byVehicle.set(d.vehicleId, list);
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const usedIds = new Set(trainVehicles.map((v) => v.vehicleId));
  async function change(method: string, body: object) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/vlaky/${trainId}/vozidla`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setError((await res.json()).error || 'Změna se nezdařila.');
        return false;
      }
      refreshCollection(router);
      return true;
    } catch {
      setError('Spojení se nezdařilo. Zkuste to znovu.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function moveVehicle(trainVehicleId: number, direction: 'up' | 'down') {
    await change('PUT', { action: 'move', trainVehicleId, direction });
  }
  async function removeVehicle(trainVehicleId: number) {
    if (confirm('Odebrat vozidlo ze soupravy?')) await change('DELETE', { trainVehicleId });
  }

  function classLabel(classType: string | null) {
    if (!classType) return null;
    if (classType === '1') return '1. tř.';
    if (classType === '2') return '2. tř.';
    if (classType === 'restaurant') return 'Rest.';
    return classType;
  }

  return (
    <div className="rounded-lg border border-divider">
      <h2 className="border-b border-divider px-4 py-3 font-semibold">Seznam vozidel</h2>

      {trainVehicles.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-divider text-left text-xs uppercase text-secondary">
                <th className="px-4 py-2 w-10">#</th>
                <th className="px-4 py-2">Vozidlo</th>
                <th className="px-4 py-2">Třída</th>
                <th className="px-4 py-2">DCC</th>
                <th className="px-4 py-2">Poznámky</th>
                <th className="px-4 py-2 w-24">Řazení</th>
              </tr>
            </thead>
            <tbody>
              {trainVehicles.map((tv, i) => (
                <tr key={tv.id} className="border-b border-divider hover:bg-subtle">
                  <td className="px-4 py-2 text-secondary">{tv.position}</td>
                  <td className="px-4 py-2 font-medium">
                    <Link
                      href={`/${vehicleSection({ type: tv.vehicleType, wagonKind: tv.wagonKind })}/${tv.vehicleId}`}
                      className="hover:text-accent"
                    >
                      {tv.operator && <span className="text-secondary">{tv.operator} </span>}
                      {tv.designation}
                    </Link>
                    <div className="mt-1">
                      <EquipmentIcons
                        value={byId.get(tv.vehicleId) ?? {}}
                        wagon={tv.vehicleType === 'wagon'}
                        activeOnly
                      />
                    </div>
                    {tv.vehicleType === 'wagon' &&
                      byId.get(tv.vehicleId)?.hasSpeaker &&
                      (i === 0 || trainVehicles[i - 1].vehicleType !== 'loco') && (
                        <p className="mt-1 text-xs font-normal text-accent">
                          Vůz s reproduktorem zařaďte hned za lokomotivu.
                        </p>
                      )}
                    {tv.vehicleType === 'wagon' && byId.get(tv.vehicleId)?.hasSpeaker && (
                      <WagonSpeakerSummary
                        address={byId.get(tv.vehicleId)?.dccAddress ?? null}
                        decoders={byVehicle.get(tv.vehicleId) ?? []}
                      />
                    )}
                    <span className="ml-1 text-[10px] uppercase text-secondary">
                      {tv.vehicleType === 'loco' ? 'lok' : `kus #${tv.vehicleId}`}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-secondary">
                    {tv.vehicleType === 'loco' ? (
                      <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium uppercase text-white">
                        Lok
                      </span>
                    ) : (
                      classLabel(tv.classType) || '—'
                    )}
                  </td>
                  <td className="px-4 py-2 font-mono text-secondary">{tv.dccAddresses || '—'}</td>
                  <td className="px-4 py-2 text-xs text-secondary">{tv.notes}</td>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveVehicle(tv.id, 'up')}
                        disabled={i === 0 || busy}
                        className="ui-icon-button"
                        title="Nahoru"
                        aria-label="Posunout vůz nahoru"
                      >
                        <ArrowUpIcon className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        onClick={() => moveVehicle(tv.id, 'down')}
                        disabled={i === trainVehicles.length - 1 || busy}
                        className="ui-icon-button"
                        title="Dolů"
                        aria-label="Posunout vůz dolů"
                      >
                        <ArrowDownIcon className="size-4" aria-hidden="true" />
                      </button>
                      <button
                        onClick={() => removeVehicle(tv.id)}
                        disabled={busy}
                        className="ui-icon-button text-danger"
                        title="Odebrat"
                        aria-label="Odebrat vůz ze soupravy"
                      >
                        <XMarkIcon className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <TrainVehiclePicker
        kind={kind}
        allVehicles={allVehicles}
        usedIds={usedIds}
        busy={busy}
        onAdd={(target) => change('POST', target)}
      />
      {error && (
        <p role="alert" className="px-4 pb-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
