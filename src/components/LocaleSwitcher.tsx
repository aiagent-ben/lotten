"use client";

import { useState, useRef, useEffect, useId } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { locales } from '@/i18n/routing';
import { cn } from '@/lib/utils';

const localeMeta: Record<string, { short: string; label: string }> = {
  en: { short: 'EN', label: 'English' },
  zh: { short: '中文', label: '中文' },
  my: { short: 'BM', label: 'Bahasa Melayu' },
};

export function LocaleSwitcher() {
  const t = useTranslations('localeSwitcher');
  const currentLocale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const currentMeta = localeMeta[currentLocale] || {
    short: currentLocale.toUpperCase(),
    label: currentLocale.toUpperCase(),
  };

  const targetHref = searchParams?.toString()
    ? { pathname, query: Object.fromEntries(searchParams.entries()) }
    : pathname;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && open) {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const handleFocusOut = (event: FocusEvent) => {
      if (
        open &&
        ref.current &&
        event.relatedTarget instanceof Node &&
        !ref.current.contains(event.relatedTarget)
      ) {
        setOpen(false);
      }
    };

    const container = ref.current;
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    container?.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      container?.removeEventListener('focusout', handleFocusOut);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        ref={triggerRef}
        type="button"
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium tracking-wide text-stone-600 dark:text-stone-300 hover:text-stone-950 dark:hover:text-stone-50 hover:bg-stone-100/80 dark:hover:bg-stone-800/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/60 dark:focus-visible:ring-amber-300/60 transition-colors cursor-pointer"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={t('select_language')}
        aria-expanded={open}
        aria-controls={menuId}
      >
        <Globe className="h-4 w-4 opacity-80" aria-hidden="true" />
        <span>{currentMeta.short}</span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 opacity-70 transition-transform motion-reduce:transition-none',
            open && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={menuId}
          className="absolute right-0 mt-2 min-w-[152px] rounded-lg border border-stone-200/90 dark:border-stone-800 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md shadow-lg py-1 z-50"
        >
          <ul className="space-y-0.5 px-1">
            {locales.map((locale) => {
              const isCurrent = locale === currentLocale;
              const meta = localeMeta[locale] || {
                short: locale.toUpperCase(),
                label: locale.toUpperCase(),
              };

              return (
                <li key={locale}>
                  <Link
                    href={targetHref}
                    locale={locale}
                    onClick={() => setOpen(false)}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-sm transition-colors',
                      isCurrent
                        ? 'text-stone-950 dark:text-stone-50 bg-stone-100/70 dark:bg-stone-800/70 font-medium'
                        : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100/60 dark:hover:bg-stone-800/60 hover:text-stone-950 dark:hover:text-stone-50'
                    )}
                  >
                    <span>{meta.label}</span>
                    {isCurrent && (
                      <Check
                        className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300 flex-shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
