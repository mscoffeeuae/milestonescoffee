import { TrackedLink } from './tracked-link';

interface BranchMobileBarProps {
  isAr: boolean;
  slug: string;
  directionsUrl: string | null;
  phone: string | null;
  /** Digits only. */
  whatsapp: string | null;
}

/** Sticky bottom bar for phones: Directions + Call + WhatsApp. Hidden from md up. */
export function BranchMobileBar({ isAr, slug, directionsUrl, phone, whatsapp }: BranchMobileBarProps) {
  if (!directionsUrl && !phone && !whatsapp) return null;
  const base = 'ms-btn flex-1';
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 print:hidden border-t border-black/10 bg-white/95 p-3 backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-lg gap-2">
        {directionsUrl && (
          <TrackedLink slug={slug} kind="directions" href={directionsUrl} target="_blank" rel="noopener noreferrer" className={`${base} ms-btn-primary`}>
            {isAr ? 'الاتجاهات' : 'Directions'}
          </TrackedLink>
        )}
        {phone && (
          <TrackedLink slug={slug} kind="call" href={`tel:${phone.replace(/\s+/g, '')}`} className={`${base} ms-btn-secondary`}>
            {isAr ? 'اتصل' : 'Call'}
          </TrackedLink>
        )}
        {whatsapp && (
          <TrackedLink slug={slug} kind="whatsapp" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={`${base} ms-btn-secondary`}>
            WhatsApp
          </TrackedLink>
        )}
      </div>
    </div>
  );
}
