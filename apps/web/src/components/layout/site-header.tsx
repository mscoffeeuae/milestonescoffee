import Image from 'next/image';
import Link from 'next/link';
import type { Locale } from '@milestones/contracts';

interface SiteHeaderProps { locale: Locale; }

export function SiteHeader({ locale }: SiteHeaderProps) {
  const isAr = locale === 'ar';
  const navLinks = [
    { href: `/${locale}/menu`,        label: isAr ? 'القائمة'      : 'Our Menu' },
    { href: `/${locale}/locations`,   label: isAr ? 'فروعنا'       : 'Our Locations' },
    { href: `/${locale}/gallery`,     label: isAr ? 'معرض الصور'   : 'Gallery' },
    { href: `/${locale}/coffeebeans`, label: isAr ? 'حبوب القهوة'  : 'Coffee Beans' },
    { href: `/${locale}/about`,       label: isAr ? 'من نحن'        : 'About' },
    { href: `/${locale}/blog`,        label: isAr ? 'المدونة'       : 'Blog' },
    { href: `/${locale}/contact`,     label: isAr ? 'تواصل معنا'   : 'Contact' },
  ];
  const linkCls = 'text-[0.9rem] font-semibold text-[var(--color-brand-espresso)] no-underline border-b-2 border-transparent py-1 transition-colors hover:border-[var(--color-brand-gold,#C9A86C)]';
  const langLink = (
    <Link
      href={locale === 'en' ? '/ar' : '/en'}
      className="shrink-0 rounded-md border border-[var(--color-border)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-brand-espresso)] no-underline"
    >
      {locale === 'en' ? 'العربية' : 'English'}
    </Link>
  );
  return (
    <header
      role="banner"
      className="sticky top-0 z-[100] border-b border-[var(--color-border)] px-4 backdrop-blur md:px-[var(--spacing-xl)]"
      style={{ background: 'rgba(255,255,255,0.97)' }}
    >
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4">
        <Link href={`/${locale}`} aria-label="Milestones Coffee — Home" className="shrink-0">
          <Image src="https://milestonescoffee.ae/wp-content/uploads/2024/11/mile_logo.png" alt="Milestones Coffee" width={120} height={40} priority style={{ objectFit: 'contain' }} />
        </Link>

        {/* Desktop navigation */}
        <nav aria-label={isAr ? 'التنقل الرئيسي' : 'Main navigation'} className="hidden items-center gap-[var(--spacing-lg)] lg:flex">
          {navLinks.map(({ href, label }) => (
            <Link key={href} href={href} className={linkCls}>{label}</Link>
          ))}
        </nav>
        <div className="hidden lg:block">{langLink}</div>

        {/* Phones and tablets: language switch + menu button (no JavaScript needed) */}
        <div className="flex items-center gap-2 lg:hidden">
          {langLink}
          <details className="group relative">
            <summary
              aria-label={isAr ? 'القائمة' : 'Menu'}
              className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-md border border-[var(--color-border)] text-xl text-[var(--color-brand-espresso)] [&::-webkit-details-marker]:hidden"
            >
              <span aria-hidden className="group-open:hidden">☰</span>
              <span aria-hidden className="hidden group-open:inline">✕</span>
            </summary>
            <nav
              aria-label={isAr ? 'التنقل الرئيسي' : 'Main navigation'}
              className="absolute end-0 top-12 w-60 rounded-xl border border-[var(--color-border)] bg-white p-2 shadow-xl"
            >
              <ul role="list" className="m-0 list-none p-0">
                {navLinks.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href} className="block rounded-lg px-3 py-2.5 text-[0.95rem] font-semibold text-[var(--color-brand-espresso)] no-underline hover:bg-[var(--color-brand-ivory,#FAF8F5)]">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
