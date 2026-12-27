import type { Locale } from '@/lib/i18n/config';

export const helpApi = {
    texts: (l: Locale) =>
        l === 'uk'
            ? import('@/messages/uk/help.json')
            : import('@/messages/en/help.json'),
};
