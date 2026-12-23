'use client';
import Link from 'next/link';
import type { ComponentProps } from 'react';

// Only for query changes on the current page. Link retains modified clicks.
export function LocalLink({
  href,
  ...props
}: Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate' | 'prefetch'> & { href: string }) {
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onNavigate={(event) => {
        event.preventDefault();
        window.history.pushState(null, '', href);
      }}
    />
  );
}
