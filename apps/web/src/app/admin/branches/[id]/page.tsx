import Link from 'next/link';
import { requireAdmin } from '@/lib/admin/guard';
import { getT } from '@/lib/admin/lang';
import { getBranch } from '@/lib/admin/branch-data';
import { BranchForm } from '@/components/admin/branch-form';

export const dynamic = 'force-dynamic';

export default async function EditBranchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ err?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { err } = await searchParams;
  const { lang, t } = await getT();
  const branch = await getBranch(decodeURIComponent(id));
  return (
    <div className="space-y-[var(--spacing-lg)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{t('editBranch')}</h1>
        <Link href="/admin/branches" className="text-sm text-[var(--color-interactive-hover)] hover:underline">{t('branches')}</Link>
      </div>
      {branch ? <BranchForm branch={branch} t={t} lang={lang} error={err} /> : <p className="text-sm text-[var(--color-text-muted)]">{t('notFound')}</p>}
    </div>
  );
}
