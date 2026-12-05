'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { WagonAppearance } from './wagon-piece-row';

export function WagonNavigation({ section, selectedId, pieceIds, appearances }: {
  section: string; selectedId: number; pieceIds: number[]; appearances: WagonAppearance[];
}) {
  const pathname = usePathname();
  const routeId = Number(pathname.split('/').pop());
  const vehicleId = pieceIds.includes(routeId) ? routeId : selectedId;
  const trains = appearances.filter(appearance => appearance.vehicleId === vehicleId);

  return <nav aria-label="Navigace vozu" className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
    <Link href={`/${section}`} className="text-secondary hover:text-accent">&larr; Zpět na vozidla</Link>
    {trains.map(train => <Link key={train.trainId} href={`/soupravy?souprava=${train.trainId}`} className="text-accent hover:underline">
      Zobrazit v soupravě · {[train.trainCategory, train.trainNumber, train.trainName].filter(Boolean).join(' ') || 'Souprava'}
    </Link>)}
  </nav>;
}
