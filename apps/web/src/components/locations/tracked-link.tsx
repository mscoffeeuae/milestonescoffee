'use client';

import type { AnchorHTMLAttributes } from 'react';
import { trackBranchClick } from '@/lib/track-click';

/** <a> that counts the click for the branch insights report. */
export function TrackedLink({ slug, kind, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { slug: string; kind: string }) {
  return (
    <a
      {...rest}
      onClick={(e) => {
        trackBranchClick(slug, kind);
        onClick?.(e);
      }}
    />
  );
}
