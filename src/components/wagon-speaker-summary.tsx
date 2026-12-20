import type { TrainDecoder } from '@/lib/decoder-records';
import { functionLabel } from '@/lib/decoder-config';

/** Keep every decoder identifiable: a speaker flag alone cannot select its decoder. */
export function WagonSpeakerSummary({
  address,
  decoders,
}: {
  address: number | null;
  decoders: TrainDecoder[];
}) {
  return (
    <div className="mt-1 space-y-1 text-xs font-normal text-accent">
      <p>Vůz s reproduktorem · před jízdou zapněte zvuk.</p>
      {decoders.length ? (
        decoders.map((decoder) => (
          <p key={decoder.id} className="break-words">
            {decoder.name} · DCC {decoder.address ?? address ?? 'nevyplněna'}
            {decoder.functions
              .filter((fn) => fn.category === 'sound')
              .map((fn) => ` · F${fn.functionNumber} ${functionLabel(fn)}`)
              .join('')}
          </p>
        ))
      ) : (
        <p>DCC {address ?? 'nevyplněna'} · konfigurace dekodéru není vyplněna.</p>
      )}
    </div>
  );
}
