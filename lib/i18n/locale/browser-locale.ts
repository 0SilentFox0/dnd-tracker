import { readLocaleCookie } from './client-cookie';
import { resolveLocale } from './resolve-locale';

import type { Locale } from '@/lib/i18n/config';

/** Mirrors the server: cookie, then the browser languages (the Accept-Language source), then the default */
export const readBrowserLocale = (): Locale =>
    resolveLocale({
        cookie: readLocaleCookie(),
        acceptLanguage: navigator.languages.join(','),
    });
