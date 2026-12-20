import { requireUser } from '@/lib/auth-guards';
import { getTrain } from '@/lib/train-storage';
import { trainId as idSchema } from '@/lib/train-input';
import { notFound } from 'next/navigation';
import { TrainForm } from '@/components/train-form';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function EditTrainPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) notFound();
  const trainId = parsed.data;
  const train = await getTrain(trainId);
  if (!train) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href={`/soupravy/${train.id}`}
        className="mb-4 inline-block text-sm text-secondary hover:text-secondary"
      >
        &larr; Zpět
      </Link>
      <h1 className="mb-6 text-2xl font-bold">
        Upravit: {train.category} {train.number} {train.name}
      </h1>
      <TrainForm
        train={{
          id: train.id,
          kind: train.kind,
          number: train.number || '',
          name: train.name || '',
          category: train.category || '',
          route: train.route || '',
          era: train.era || '',
          notes: train.notes || '',
        }}
      />
    </div>
  );
}
