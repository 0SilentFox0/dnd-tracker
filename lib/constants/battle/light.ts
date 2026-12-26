export const LIGHT_LEVELS = ['bright', 'dim', 'darkness'] as const;

export type LightLevel = (typeof LIGHT_LEVELS)[number];
