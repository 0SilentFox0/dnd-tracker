import type { SystemI18n } from './meta';

export const i18nNamespaces = ({
    packs,
    rules,
    log,
    server,
    pages,
}: SystemI18n): string[] => [
    ...Object.values(packs ?? {}).flat(),
    ...(rules ?? []),
    ...(log ?? []),
    ...(server ?? []),
    ...Object.values(pages ?? {}).flat(),
];
