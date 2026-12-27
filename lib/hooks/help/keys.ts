import type { Locale } from '@/lib/i18n/config';

export const helpKeys = {
    texts: (locale: Locale) => ['help-texts', locale] as const,
};
