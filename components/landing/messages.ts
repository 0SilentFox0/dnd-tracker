import type { Translator } from '@/lib/i18n/translator';

export function keysOf(t: Translator, path: string): string[] {
    const node = t.raw(path);

    return node && typeof node === 'object' ? Object.keys(node) : [];
}
