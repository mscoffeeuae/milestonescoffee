import Image from 'next/image';
import Link from 'next/link';
import { saveBranchAction, deleteBranchAction } from '@/app/admin/branches/actions';
import { DAYS, DAY_LABELS, EMIRATES, SERVICE_OPTIONS, type BranchDetail } from '@/lib/admin/branch-data';
import { EMIRATE_LABELS } from '@/lib/admin/data';
import type { AdminLang, T } from '@/lib/admin/i18n';
import { Card } from './ui';
import { ImagePicker } from './image-picker';
import { imagePickerLabels } from './image-labels';

const input =
  'w-full rounded-[var(--radius-md)] border border-[var(--color-border-strong)] bg-[var(--color-bg-base)] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--color-focus-ring)]';
const lbl = 'block text-sm';
const cap = 'mb-1 block text-[var(--color-text-secondary)]';
const section = 'sm:col-span-2 mt-2 border-t border-[var(--color-border)] pt-4 text-sm font-semibold text-[var(--color-text-primary)]';

const ERR = {
  config: 'errConfig', name: 'errName', emirate: 'errEmirate', phone: 'errPhone', url: 'errUrl', coords: 'errCoords',
  hours: 'errHours', long: 'errLong', confirm: 'msgBulkConfirm', imagetype: 'errImageType', imagesize: 'errImageSize',
  imagedecode: 'errImageDecode', save: 'errSave',
} as const;

export function BranchForm({ branch, t, lang, error }: { branch: BranchDetail | null; t: T; lang: AdminLang; error?: string | undefined }) {
  const errKey = error && error in ERR ? ERR[error as keyof typeof ERR] : null;
  const b = branch;
  return (
    <div className="space-y-[var(--spacing-lg)]">
      <Card>
        {errKey && <p role="alert" className="mb-4 text-sm text-[var(--color-error)]">{t(errKey)}</p>}
        <form action={saveBranchAction} className="grid max-w-3xl gap-4 sm:grid-cols-2">
          {b && <input type="hidden" name="id" value={b._id} />}

          <label className={lbl}>
            <span className={cap}>{t('nameEn')}</span>
            <input name="nameEn" required minLength={2} maxLength={80} defaultValue={b?.nameEn ?? ''} className={input} />
          </label>
          <label className={lbl}>
            <span className={cap}>{t('nameAr')}</span>
            <input name="nameAr" required minLength={2} maxLength={80} dir="rtl" lang="ar" defaultValue={b?.nameAr ?? ''} className={input} />
          </label>

          <label className={lbl}>
            <span className={cap}>{t('emirate')}</span>
            <select name="emirate" required defaultValue={b?.emirate ?? 'abu-dhabi'} className={input}>
              {EMIRATES.map((e) => (
                <option key={e} value={e}>{EMIRATE_LABELS[e]?.[lang] ?? e}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end text-sm">
            <label className="inline-flex items-center gap-2">
              <input type="checkbox" name="isActive" defaultChecked={b ? b.isActive : true} /> {t('visibleOnSite')}
            </label>
          </div>

          <p className={section}>{t('contactLocation')}</p>
          <label className={lbl}>
            <span className={cap}>{t('addressEn')}</span>
            <textarea name="addressEn" rows={2} maxLength={300} defaultValue={b?.addressEn ?? ''} className={input} />
          </label>
          <label className={lbl}>
            <span className={cap}>{t('addressAr')}</span>
            <textarea name="addressAr" rows={2} maxLength={300} dir="rtl" lang="ar" defaultValue={b?.addressAr ?? ''} className={input} />
          </label>
          <label className={lbl}>
            <span className={cap}>{t('phone')}</span>
            <input name="phone" type="tel" inputMode="tel" dir="ltr" placeholder="+971 2 123 4567" defaultValue={b?.phone ?? ''} className={input} />
          </label>
          <label className={lbl}>
            <span className={cap}>{t('whatsapp')}</span>
            <input name="whatsapp" type="tel" inputMode="tel" dir="ltr" placeholder="+971 50 123 4567" defaultValue={b?.whatsapp ?? ''} className={input} />
          </label>
          <label className={`${lbl} sm:col-span-2`}>
            <span className={cap}>{t('mapsUrl')}</span>
            <input name="googleMapsUrl" type="url" dir="ltr" placeholder="https://maps.google.com/…" defaultValue={b?.googleMapsUrl ?? ''} className={input} />
          </label>
          <p className={section}>{t('orderOnline')}</p>
          <label className={`${lbl} sm:col-span-2`}>
            <span className={cap}>Talabat</span>
            <input name="talabatUrl" type="url" dir="ltr" placeholder="https://www.talabat.com/uae/…" defaultValue={b?.talabatUrl ?? ''} className={input} />
          </label>
          <label className={lbl}>
            <span className={cap}>Deliveroo</span>
            <input name="deliverooUrl" type="url" dir="ltr" placeholder="https://deliveroo.ae/…" defaultValue={b?.deliverooUrl ?? ''} className={input} />
          </label>
          <label className={lbl}>
            <span className={cap}>Careem</span>
            <input name="careemUrl" type="url" dir="ltr" placeholder="https://…" defaultValue={b?.careemUrl ?? ''} className={input} />
          </label>
          <p className="-mt-2 text-xs text-[var(--color-text-muted)] sm:col-span-2">{t('orderOnlineHint')}</p>

          <p className={section}>{t('mapPosition')}</p>
          <label className={lbl}>
            <span className={cap}>{t('latitude')}</span>
            <input name="lat" type="number" step="any" min={-90} max={90} dir="ltr" defaultValue={b?.lat ?? ''} className={input} />
          </label>
          <label className={lbl}>
            <span className={cap}>{t('longitude')}</span>
            <input name="lng" type="number" step="any" min={-180} max={180} dir="ltr" defaultValue={b?.lng ?? ''} className={input} />
          </label>

          <p className={section}>{t('openingHours')}</p>
          <div className="sm:col-span-2">
            <p className="mb-2 text-xs text-[var(--color-text-muted)]">{t('hoursHint')}</p>
            <label className="mb-3 inline-flex items-center gap-2 text-sm">
              <input type="checkbox" name="sameAllDays" /> {t('sameAllDays')}
            </label>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] text-sm">
                <thead>
                  <tr className="text-xs text-[var(--color-text-muted)]">
                    <th className="py-1 text-start font-medium">{t('day')}</th>
                    <th className="py-1 text-start font-medium">{t('opens')}</th>
                    <th className="py-1 text-start font-medium">{t('closes')}</th>
                    <th className="py-1 text-start font-medium">{t('closedAllDay')}</th>
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map((d) => (
                    <tr key={d} className="border-t border-[var(--color-border)]">
                      <th scope="row" className="py-1.5 pe-3 text-start font-medium">{DAY_LABELS[d][lang]}</th>
                      <td className="py-1.5 pe-2">
                        <input type="time" name={`${d}Open`} aria-label={`${DAY_LABELS[d][lang]} ${t('opens')}`} defaultValue={b?.hours[d].open ?? ''} className={input} />
                      </td>
                      <td className="py-1.5 pe-2">
                        <input type="time" name={`${d}Close`} aria-label={`${DAY_LABELS[d][lang]} ${t('closes')}`} defaultValue={b?.hours[d].close ?? ''} className={input} />
                      </td>
                      <td className="py-1.5">
                        <input type="checkbox" name={`${d}Closed`} aria-label={`${DAY_LABELS[d][lang]} ${t('closedAllDay')}`} defaultChecked={b?.hours[d].closed ?? false} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <label className={lbl}>
            <span className={cap}>{t('hoursNoteEn')}</span>
            <input name="openingHoursNoteEn" maxLength={100} placeholder="Ramadan hours may vary." defaultValue={b?.openingHoursNoteEn ?? ''} className={input} />
          </label>
          <label className={lbl}>
            <span className={cap}>{t('hoursNoteAr')}</span>
            <input name="openingHoursNoteAr" maxLength={100} dir="rtl" lang="ar" defaultValue={b?.openingHoursNoteAr ?? ''} className={input} />
          </label>

          <fieldset className="m-0 border-0 p-0 sm:col-span-2">
            <legend className={section}>{t('services')}</legend>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
              {SERVICE_OPTIONS.map((o) => (
                <label key={o.value} className="inline-flex items-center gap-2">
                  <input type="checkbox" name="services" value={o.value} defaultChecked={Boolean(b?.services.includes(o.value))} />
                  {o[lang]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="sm:col-span-2">
            <p className={section}>{t('mainPhoto')}</p>
            <div className="mt-3">
              <ImagePicker label={t('image')} labels={imagePickerLabels(t)} />
            </div>
            {b?.heroUrl && (
              <div className="mt-2 flex items-center gap-3 text-sm">
                <Image src={b.heroUrl} alt="" width={160} height={107} sizes="160px" className="h-20 w-30 rounded-[var(--radius-md)] object-cover" />
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" name="removeImage" /> {t('removeImage')}
                </label>
              </div>
            )}
            {b && (
              <p className="mt-2 text-xs text-[var(--color-text-muted)]">
                {t('gallery')}: {b.galleryCount}/10 ·{' '}
                <Link href={`/admin/branches/${encodeURIComponent(b._id)}/gallery`} className="text-[var(--color-interactive-hover)] hover:underline">{t('manageGallery')}</Link>
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" className="rounded-[var(--radius-md)] bg-[var(--color-interactive)] px-5 py-2 text-sm font-medium text-white hover:bg-[var(--color-interactive-hover)]">
              {t('save')}
            </button>
            <Link href="/admin/branches" className="rounded-[var(--radius-md)] border border-[var(--color-border)] px-5 py-2 text-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-muted)]">
              {t('cancel')}
            </Link>
            {b?.slug && (
              <a href={`/${lang}/locations/${b.slug}`} target="_blank" rel="noreferrer" className="ms-auto self-center text-sm text-[var(--color-interactive-hover)] hover:underline">
                {t('viewOnSite')} ↗
              </a>
            )}
          </div>
        </form>
      </Card>

      {b && (
        <Card>
          <details>
            <summary className="cursor-pointer text-sm font-medium text-[var(--color-error)]">{t('deleteBranch')}</summary>
            <form action={deleteBranchAction} className="mt-3 space-y-2 text-sm">
              <input type="hidden" name="id" value={b._id} />
              <p className="text-[var(--color-text-secondary)]">{t('deleteBranchWarn')}</p>
              <label className="flex items-start gap-2"><input type="checkbox" name="confirmDelete" className="mt-0.5" /> {t('bulkUnderstand')}</label>
              <button type="submit" className="rounded-[var(--radius-md)] bg-[var(--color-error)] px-4 py-1.5 text-white">{t('delYes')}</button>
            </form>
          </details>
        </Card>
      )}
    </div>
  );
}
