import { useEffect, useState } from 'react';
import {
  Check,
  Flower2,
  Leaf,
  Loader2,
  Snowflake,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  detectPersianSeason,
  resolveActiveSeason,
  SEASON_IDS,
  SEASON_META,
} from '../../data/seasonalTheme';
import type {
  SeasonalThemeMode,
  SeasonalThemeSettings,
  SeasonId,
} from '../../types/store';

interface AdminSeasonalThemeCardProps {
  settings: SeasonalThemeSettings;
  onSave: (next: SeasonalThemeSettings) => Promise<void> | void;
}

const SEASON_ICONS: Record<SeasonId, typeof Sun> = {
  spring: Flower2,
  summer: Sun,
  autumn: Leaf,
  winter: Snowflake,
};

const MODE_OPTIONS: { value: SeasonalThemeMode; label: string; hint: string }[] = [
  {
    value: 'auto',
    label: 'خودکار (تقویم شمسی)',
    hint: 'تغییر خودکار رنگ و افکت سایت هم‌زمان با تغییر فصل در تقویم شمسی.',
  },
  {
    value: 'manual',
    label: 'دستی',
    hint: 'قفل کردن ظاهر سایت روی یک فصل دلخواه یا تست سریع فصل‌ها.',
  },
  {
    value: 'off',
    label: 'خاموش (تم پیش‌فرض)',
    hint: 'نمایش نسخه همیشگی سایت بدون رنگ‌بندی یا افکت فصلی.',
  },
];

export function AdminSeasonalThemeCard({
  settings,
  onSave,
}: AdminSeasonalThemeCardProps) {
  const [draft, setDraft] = useState<SeasonalThemeSettings>(settings);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const calendarSeason = detectPersianSeason();
  const activeSeason = resolveActiveSeason(draft);
  const activeModeMeta = MODE_OPTIONS.find((m) => m.value === draft.mode);

  const handleSave = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await onSave(draft);
      setFeedback({
        type: 'success',
        text: 'تنظیمات تم چهارفصل با موفقیت ذخیره و روی سایت اعمال شد.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'خطا در ذخیره تنظیمات تم چهارفصل.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="bg-white dark:bg-[#111827] rounded-2xl border border-slate-200 dark:border-white/[0.08] p-5 sm:p-6 space-y-5 shadow-sm shadow-slate-900/[0.02] dark:shadow-none">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-indigo-500/12 text-[#6366F1] dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" strokeWidth={2} />
            </span>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              تم چهارفصل سایت
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            تغییر ظریف و شیک رنگ تأکید و افکت پس‌زمینه کل سایت بر اساس تقویم شمسی، بدون افت سرعت روی موبایل.
          </p>
        </div>

        <div className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-white/[0.06] border border-slate-200 dark:border-white/[0.08] rounded-xl px-3 py-1.5 inline-flex items-center gap-2 whitespace-nowrap">
          {activeSeason ? (
            <>
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: SEASON_META[activeSeason].swatchHex }}
              />
              <span>
                فصل فعال فعلی:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {SEASON_META[activeSeason].label}
                </strong>
              </span>
            </>
          ) : (
            <span>حالت فعلی: تم پیش‌فرض سایت</span>
          )}
        </div>
      </div>

      {/* Mode Selector */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          حالت انتخاب فصل
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#0B0F19] border border-slate-200/70 dark:border-white/[0.06]">
          {MODE_OPTIONS.map((option) => {
            const active = draft.mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setDraft((prev) => ({ ...prev, mode: option.value }));
                  if (feedback) setFeedback(null);
                }}
                className={`h-9 px-3 rounded-lg text-xs font-semibold transition-all active:scale-[0.98] whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        {activeModeMeta && (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {activeModeMeta.hint}
            {draft.mode === 'auto' && (
              <>
                {' '}
                (تشخیص تقویم امروز:{' '}
                <strong className="text-slate-700 dark:text-slate-200">
                  {SEASON_META[calendarSeason].label}
                </strong>
                )
              </>
            )}
          </p>
        )}
      </div>

      {/* Manual 4-Season Picker */}
      {draft.mode === 'manual' && (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            انتخاب فصل دلخواه
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {SEASON_IDS.map((seasonId) => {
              const meta = SEASON_META[seasonId];
              const Icon = SEASON_ICONS[seasonId];
              const selected = draft.manualSeason === seasonId;
              return (
                <button
                  key={seasonId}
                  type="button"
                  onClick={() => {
                    setDraft((prev) => ({ ...prev, manualSeason: seasonId }));
                    if (feedback) setFeedback(null);
                  }}
                  className={`relative p-3 rounded-xl border text-right transition-all active:scale-[0.98] cursor-pointer space-y-2 ${
                    selected
                      ? 'border-[#6366F1] bg-indigo-500/10 dark:bg-indigo-500/15 shadow-sm'
                      : 'border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-[#0B0F19] hover:border-slate-300 dark:hover:border-white/[0.16]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: meta.swatchHex }}
                    >
                      <Icon className="w-4 h-4" strokeWidth={2} />
                    </span>
                    {selected && (
                      <Check className="w-4 h-4 text-[#6366F1] dark:text-indigo-300 shrink-0" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {meta.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {meta.monthsLabel}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Effects Toggle */}
      <div className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F19] border border-slate-200 dark:border-white/[0.08]">
        <div className="space-y-0.5">
          <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
            افکت‌های انیمیشنی فصلی
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            نمایش ملایم برف، برگ، شکوفه یا هاله آفتاب در کل پس‌زمینه سایت و پشت کارت‌های محصولات (بدون مزاحمت برای کلیک).
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={draft.enableEffects}
          aria-label="فعال یا غیرفعال کردن افکت‌های انیمیشنی فصلی"
          disabled={draft.mode === 'off'}
          onClick={() => {
            setDraft((prev) => ({
              ...prev,
              enableEffects: !prev.enableEffects,
            }));
            if (feedback) setFeedback(null);
          }}
          className={`relative w-11 h-6 rounded-full transition-colors shrink-0 disabled:opacity-45 cursor-pointer ${
            draft.enableEffects && draft.mode !== 'off'
              ? 'bg-[#6366F1]'
              : 'bg-slate-300 dark:bg-white/20'
          }`}
        >
          <span
            className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all duration-200 ${
              draft.enableEffects && draft.mode !== 'off'
                ? 'right-0.5'
                : 'right-[22px]'
            }`}
          />
        </button>
      </div>

      {feedback && (
        <p
          className={`text-xs font-medium ${
            feedback.type === 'success'
              ? 'text-[#10B981]'
              : 'text-rose-600 dark:text-rose-400'
          }`}
        >
          {feedback.text}
        </p>
      )}

      <div className="flex items-center justify-end pt-1">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving}
          className="h-10 px-5 rounded-xl bg-[#6366F1] hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
        >
          {isSaving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Check className="w-4 h-4" />
          )}
          <span>ذخیره تغییرات</span>
        </button>
      </div>
    </section>
  );
}
