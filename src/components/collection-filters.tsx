'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useOptimistic, useTransition } from 'react';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import { OperatorLogo, operatorLogos } from './operator-logo';
import { FilterDropdown } from './filter-dropdown';
import { CollectionToolbar } from './collection-toolbar';
import { FILTER_STATE_MARKER, resetFilterQuery } from '@/lib/collection-filter-memory';
import type { FilterKey, FilterOption } from '@/lib/collection-filters';

function operatorOption(option: FilterOption, location: 'trigger' | 'option') {
  // Keep "all", unavailable values and unknown operators readable. Full operator
  // names also remain the option's accessible name, tooltip and typeahead text.
  if (option.label !== option.value || !operatorLogos[option.value]) return option.label;
  if (option.value === 'ČSD/ČD')
    return (
      <span className="flex items-center gap-2">
        <OperatorLogo operator="ČSD" height={18} />
        <span aria-hidden="true">/</span>
        <OperatorLogo operator="ČD" height={18} />
      </span>
    );
  return <OperatorLogo operator={option.value} height={18} maxWidth={location === 'trigger' ? 96 : 160} />;
}

export type CollectionFilter = { key: FilterKey; label: string; options: FilterOption[] };

export function CollectionFilters({
  filters,
  count,
  total,
  wagons = false,
  catalog = false,
}: {
  filters: CollectionFilter[];
  count: number;
  total: number;
  wagons?: boolean;
  catalog?: boolean;
}) {
  const pathname = usePathname();
  const search = useSearchParams();
  // Show the selection as the menu closes, before the gallery finishes rendering.
  const [displayed, showSelection] = useOptimistic<Pick<URLSearchParams, 'get'>>(search);
  const [pending, startTransition] = useTransition();
  function update(key?: FilterKey, value?: string) {
    const params = new URLSearchParams(
      key ? search.toString() : resetFilterQuery(pathname, search.toString()),
    );
    if (key) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    params.set(FILTER_STATE_MARKER, '1');
    startTransition(() => {
      showSelection(params);
      window.history.replaceState(null, '', `${pathname}?${params}`);
    });
  }
  return (
    <CollectionToolbar>
      <section
        aria-label="Filtry sbírky"
        aria-busy={pending}
        className="flex flex-wrap items-center gap-2 py-2"
      >
        {filters.map((filter) => {
          const value = displayed.get(filter.key) || '';
          return (
            <FilterDropdown
              key={filter.key}
              label={filter.label}
              emptyLabel={`${filter.key === 'skupina' ? 'Konstrukce' : filter.label}: vše`}
              value={value}
              options={filter.options}
              disabled={pending}
              renderOption={filter.key === 'op' ? operatorOption : undefined}
              onChange={(next) => update(filter.key, next)}
              className={filter.key === 'rada' ? 'sm:w-44' : filter.key === 'skupina' ? 'sm:w-48' : 'sm:w-36'}
            />
          );
        })}
        <button
          type="button"
          onClick={() => update()}
          disabled={pending}
          aria-label="Resetovat filtry"
          title="Resetovat filtry"
          className="ui-icon-button"
        >
          <ArrowPathIcon className="size-4" aria-hidden="true" />
        </button>
        <p role="status" className="whitespace-nowrap text-xs tabular-nums text-secondary">
          {count} / {total}
          <span className="sr-only"> {catalog ? 'typů vozidel' : wagons ? 'variant' : 'lokomotiv'}</span>
        </p>
      </section>
    </CollectionToolbar>
  );
}
