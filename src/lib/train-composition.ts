const centimetres = new Intl.NumberFormat('cs-CZ', { maximumFractionDigits: 2 });

export function formatTrainLength(lengthsMm: (number | null)[]) {
  if (!lengthsMm.length) return null;
  const known = lengthsMm.filter((mm) => mm != null);
  if (!known.length) return 'Délka neznámá';
  const total = known.reduce((sum, mm) => sum + mm, 0) / 10;
  return `${known.length < lengthsMm.length ? 'min. ' : ''}${centimetres.format(total)} cm`;
}

/** Preserve the requested order, or allocate the first available physical pieces. */
export function selectPieces(available: number[], quantity: number, requested?: number[]) {
  const selected = requested ?? available.slice(0, quantity);
  const free = new Set(available);
  if (selected.length !== quantity || !selected.every((id) => free.delete(id))) return null;
  return selected;
}

export function adjacentPosition(position: number, direction: 'up' | 'down') {
  return direction === 'up' ? position - 1 : position + 1;
}
