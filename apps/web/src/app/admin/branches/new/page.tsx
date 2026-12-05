import { requireAdmin } from '@/lib/admin/guard';
import { getT } from '@/lib/admin/lang';
import { BranchForm } from '@/components/admin/branch-form';

export default async function NewBranchPage({ searchParams }: { searchParams: Promise<{ err?: string }> }) {
  await requireAdmin();
  const { err } = await searchParams;
  const { lang, t } = await getT();
  return (
    <div className="space-y-[var(--spacing-lg)]">
      <h1 className="text-2xl font-semibold" style={{ fontFamily: 'var(--font-heading)' }}>{t('addBranch')}</h1>
      <BranchForm branch={null} t={t} lang={lang} error={err} />
    </div>
  );
}
