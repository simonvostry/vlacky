import { EditAction } from '@/components/ui-actions';
import { getTrain, trainMembers, trainPicker, trainDecoders } from '@/lib/train-storage';
import { requireUser } from '@/lib/auth-guards';
import { trainId as idSchema } from '@/lib/train-input';
import { notFound } from 'next/navigation';
import { TrainComposition } from '@/components/train-composition';
import { TrainVehicleManager } from '@/components/train-vehicle-manager';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function TrainDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) notFound();
  const trainId = parsed.data;
  const train = await getTrain(trainId);
  if (!train) notFound();

  const [trainVehicles, allVehicles, decoders] = await Promise.all([
    trainMembers(trainId),
    trainPicker(),
    trainDecoders(trainId, 'manager'),
  ]);
  const byVehicle = Map.groupBy(decoders, (d) => d.vehicleId);
  const allVehiclesById = new Map(allVehicles.map((v) => [v.id, v]));
  // Flat list for manager
  const managerRows = trainVehicles.map((tv) => ({
    id: tv.tvId,
    position: tv.position,
    vehicleId: tv.vehicle.id,
    designation: tv.vehicle.designation,
    operator: tv.vehicle.operator,
    vehicleType: tv.vehicle.type,
    wagonKind: tv.vehicle.wagonKind,
    classType: tv.vehicle.classType,
    dccAddresses: [
      ...new Set(
        [
          tv.vehicle.dccAddress,
          ...(byVehicle.get(tv.vehicle.id) ?? []).map((d) => d.address ?? tv.vehicle.dccAddress),
        ].filter((a) => a !== null),
      ),
    ].join(', '),
    notes: tv.notes,
  }));

  return (
    <div className="mx-auto max-w-7xl">
      <Link
        href={`/soupravy?druh=${train.kind}`}
        className="mb-4 inline-block text-sm text-secondary hover:text-secondary"
      >
        &larr; Zpět na vlaky
      </Link>

      <div className="mb-8">
        <div className="flex items-center gap-3">
          {train.category && (
            <span className="rounded bg-muted px-2 py-1 text-sm font-bold text-foreground">
              {train.category}
            </span>
          )}
          <h1 className="text-2xl font-bold">{train.number}</h1>
          {train.name && <span className="text-xl italic text-secondary">{train.name}</span>}
        </div>
        {train.route && <p className="mt-2 text-secondary">{train.route}</p>}
        {train.era && <p className="mt-1 text-sm text-secondary">Jízdní řád {train.era}</p>}
        {train.notes && <p className="mt-2 text-sm text-secondary">{train.notes}</p>}
        <div className="mt-3">
          <EditAction href={`/soupravy/${train.id}/upravit`} label="Upravit soupravu" />
        </div>
      </div>

      <div className="rounded-lg border border-divider bg-surface p-6">
        <h2 className="mb-4 text-lg font-semibold">
          Řazení {train.kind === 'freight' ? 'nákladní' : 'osobní'} soupravy
        </h2>
        <div className="overflow-x-auto">
          <TrainComposition vehicles={trainVehicles} />
        </div>
      </div>

      {/* Vehicle manager */}
      <div className="mt-8">
        <TrainVehicleManager
          trainId={trainId}
          kind={train.kind}
          trainVehicles={managerRows}
          allVehicles={allVehicles}
          decoders={decoders.filter((d) => allVehiclesById.get(d.vehicleId)?.hasSpeaker)}
        />
      </div>
    </div>
  );
}

export const unstable_dynamicStaleTime = 300;
