'use client';

import { LocalLink } from './local-link';
import { useOverviewNavigation } from './overview-navigation';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, type ReactNode } from 'react';
import { CollectionActions } from './collection-actions';
import { CollectionToolbarSlot } from './collection-toolbar';
import { useCollectionFilterMemory } from './collection-filter-memory';
import { FILTER_STATE_MARKER } from '@/lib/collection-filter-memory';

const links = [
  { href: '/soupravy', label: 'Soupravy' },
  { href: '/lokomotivy', label: 'Loko' },
  { href: '/vozy', label: 'Osobní' },
  { href: '/nakladni-vozy', label: 'Nákladní' },
  { href: '/katalog', label: 'Katalog' },
  { href: '/dcc', label: 'DCC' },
];

const collectionActions: Record<string, { href: string; label: string }> = {
  '/soupravy': { href: '/soupravy/novy', label: 'Přidat soupravu' },
  '/lokomotivy': { href: '/lokomotivy/novy', label: 'Přidat lokomotivu' },
  '/nakladni-vozy': { href: '/nakladni-vozy/novy', label: 'Přidat nákladní vůz' },
  '/vozy': { href: '/vozy/novy', label: 'Přidat vůz' },
};

const catalogFilters = [
  { value: '', label: 'Vše' },
  { value: 'loco', label: 'Lokomotivy' },
  { value: 'wagon', label: 'Osobní vozy' },
  { value: 'freight', label: 'Nákladní vozy' },
];

export function Nav({ accountMenu }: { accountMenu: ReactNode }) {
  return (
    <Suspense>
      <NavInner accountMenu={accountMenu} />
    </Suspense>
  );
}

function NavInner({ accountMenu }: { accountMenu: ReactNode }) {
  const pathname = usePathname();
  const ready = useOverviewNavigation(pathname);
  const rememberedHref = useCollectionFilterMemory();
  const searchParams = useSearchParams();

  const addAction =
    pathname === '/soupravy' && searchParams.get('druh') === 'freight'
      ? { href: '/soupravy/novy?druh=freight', label: 'Přidat nákladní soupravu' }
      : collectionActions[pathname];
  const isKatalog = pathname === '/katalog';
  const currentTyp = searchParams.get('typ') || '';
  const showColors = searchParams.get('barvy') === '1';

  function catalogHref(overrides: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(overrides)) {
      if (v) {
        params.set(k, v);
      } else {
        params.delete(k);
      }
    }
    params.set(FILTER_STATE_MARKER, '1');
    const qs = params.toString();
    return `/katalog${qs ? `?${qs}` : ''}`;
  }

  return (
    <nav className="app-nav sticky top-0 z-50 border-b border-divider">
      <div className="flex flex-wrap items-center gap-x-4 px-4 sm:px-6 lg:px-8">
        <div className="order-1 flex min-w-0 flex-1 flex-wrap gap-x-3 gap-y-0 sm:flex-none sm:gap-4">
          {links.map((link) => {
            const isActive = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                prefetch={
                  ready &&
                  pathname !== link.href &&
                  ['/soupravy', '/lokomotivy', '/vozy', '/nakladni-vozy'].includes(link.href)
                }
                href={rememberedHref(link.href)}
                aria-current={isActive ? 'page' : undefined}
                className="nav-link"
              >
                {link.label}
              </Link>
            );
          })}
        </div>
        <CollectionToolbarSlot />
        <div className="relative order-2 ml-auto flex items-center gap-2 py-2 xl:order-3">
          {addAction && <CollectionActions {...addAction} />}
          {accountMenu}
        </div>
        {isKatalog && (
          <div className="order-6 flex w-full flex-wrap items-center gap-3 pb-3">
            {isKatalog && (
              <>
                <div className="flex flex-wrap gap-1">
                  {catalogFilters.map((f) => (
                    <LocalLink
                      key={f.value}
                      href={catalogHref({ typ: f.value || null, pohon: null, skupina: null, rada: null })}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                        currentTyp === f.value
                          ? 'bg-primary text-white'
                          : 'bg-muted text-secondary hover:bg-selected'
                      }`}
                    >
                      {f.label}
                    </LocalLink>
                  ))}
                </div>
                <LocalLink
                  href={catalogHref({ barvy: showColors ? null : '1' })}
                  className="flex items-center gap-1.5 border-l border-divider pl-3 text-xs text-secondary hover:text-foreground"
                >
                  <span
                    className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded border ${
                      showColors ? 'border-accent bg-primary text-white' : 'border-control'
                    }`}
                  >
                    {showColors && (
                      <svg
                        viewBox="0 0 12 12"
                        className="h-2.5 w-2.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                      >
                        <path d="M2 6l3 3 5-5" />
                      </svg>
                    )}
                  </span>
                  Barevné varianty
                </LocalLink>
              </>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
