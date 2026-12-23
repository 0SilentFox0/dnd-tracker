import { readLocaleCookie } from './client-cookie';
import type { Locale } from './config';
import { resolveLocale } from './resolve-locale';

/** Mirrors the server: cookie, then the browser languages (the Accept-Language source), then the default */
export const readBrowserLocale = (): Locale =>
    resolveLocale({
        cookie: readLocaleCookie(),
        acceptLanguage: navigator.languages.join(','),
    });
