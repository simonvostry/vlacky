import type { vehicleDecoders, decoderFunctions } from '@/db/schema';
import type { DecoderFunction } from './decoder-config';

/** Shared mapping for ordinary reads and authoritative write-transaction snapshots. */
type DecoderRow = typeof vehicleDecoders.$inferSelect;
export type TrainDecoder = Pick<DecoderRow, 'id' | 'vehicleId' | 'name' | 'address'> & {
  functions: DecoderFunction[];
};
export function assembleDecoderRecords<T extends Pick<DecoderRow, 'id'>>(
  decoders: T[],
  functions: (typeof decoderFunctions.$inferSelect)[],
): (T & { functions: DecoderFunction[] })[] {
  const byDecoder = Map.groupBy(functions, (f) => f.decoderId);
  return decoders.map((d) => ({
    ...d,
    functions: (byDecoder.get(d.id) ?? []).map((f): DecoderFunction => ({
      functionNumber: f.functionNumber,
      label: f.label,
      description: f.description || '',
      category: f.category === 'sound' || f.category === 'light' ? f.category : 'other',
      behavior: f.behavior === 'momentary' ? 'momentary' : 'toggle',
    })),
  }));
}
