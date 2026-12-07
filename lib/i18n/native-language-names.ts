import type { Locale } from './config';

export const NATIVE_LANGUAGE_NAMES: Record<Locale, string> = {
    uk: 'Українська',
    en: 'English',
};

export const nativeLanguageName = (code: string): string =>
    NATIVE_LANGUAGE_NAMES[code as Locale] ?? code;
