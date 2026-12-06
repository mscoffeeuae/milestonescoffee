'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from './dashboard-ui';

export type NavIcon = keyof typeof Icon;
export interface NavItem { href: string; label: string; icon: NavIcon }
export interface NavGroup { label: string; items: NavItem[] }

/** The item whose href is the longest prefix of the current path is active (so /admin/menu/qr beats /admin/menu). */
function activeHref(path: string, groups: NavGroup[]): string | null {
  let best: string | null = null;
  for (const g of groups)
    for (const { href } of g.items) {
      const hit = href === '/admin' ? path === '/admin' : path === href || path.startsWith(`${href}/`);
      if (hit && (!best || href.length > best.length)) best = href;
    }
  return best;
}

const base = 'flex items-center gap-2.5 rounded-[var(--radius-md)] text-sm transition-colors';
const on = 'bg-[var(--color-bg-muted)] font-semibold text-[var(--color-text-primary)]';
const off = 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-muted)] hover:text-[var(--color-text-primary)]';

/** Desktop: grouped vertical sidebar. Mobile: one horizontally scrollable row. */
export function AdminNav({ groups, variant }: { groups: NavGroup[]; variant: 'side' | 'bar' }) {
  const path = usePathname() ?? '/admin';
  const current = activeHref(path, groups);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    // Keep the active pill visible in the scrollable mobile bar.
    bar.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [current]);

  if (variant === 'bar') {
    return (
      <nav ref={bar} aria-label="Admin" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <ul className="m-0 flex w-max list-none gap-1 p-0 pb-2">
          {groups.flatMap((g) => g.items).map((i) => (
            <li key={i.href}>
              <Link href={i.href} aria-current={i.href === current ? 'page' : undefined} className={`${base} whitespace-nowrap px-3 py-1.5 ${i.href === current ? on : off}`}>
                <span aria-hidden className={i.href === current ? 'text-[var(--color-interactive)]' : ''}>{Icon[i.icon]}</span>
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  return (
    <nav aria-label="Admin" className="space-y-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">{g.label}</p>
          <ul className="m-0 list-none space-y-0.5 p-0">
            {g.items.map((i) => {
              const active = i.href === current;
              return (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={active ? 'page' : undefined}
                    className={`${base} relative px-3 py-2 ${active ? on : off}`}
                  >
                    {active && <span aria-hidden className="absolute inset-y-1.5 start-0 w-[3px] rounded-full bg-[var(--color-interactive)]" />}
                    <span aria-hidden className={active ? 'text-[var(--color-interactive)]' : 'text-[var(--color-text-muted)]'}>{Icon[i.icon]}</span>
                    {i.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
