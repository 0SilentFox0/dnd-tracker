export const WFRP_TEST_GROUPS = {
    magick: 'magick',
    resistMagic: 'resistMagic',
    corruption: 'corruption',
} as const;

export const isTestGroup = (v: string): boolean =>
    (Object.values(WFRP_TEST_GROUPS) as string[]).includes(v);
