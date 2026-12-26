import type { Translator } from '@/lib/i18n/translate/translator';

/** Select options whose labels are the messages `<prefix>.<key>` */
export const labelOptions = (
    t: Translator,
    keys: readonly string[],
    prefix: string
) => keys.map((k) => ({ value: k, label: t(`${prefix}.${k}`) }));
