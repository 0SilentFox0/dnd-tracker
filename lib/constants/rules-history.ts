import { MINUTE_MS } from '@/lib/constants/platform/time';

export const RULES_HISTORY = {
    maxVersions: 30,
    maxBytes: 3 * 1024 * 1024,
    keepAlways: 2,
    mergeWindowMs: 5 * MINUTE_MS,
} as const;

export const RULES_VERSION_SOURCES = [
    'initial',
    'external',
    'dm',
    'assistant',
    'api',
    'template',
    'import',
    'rollback',
] as const;

export type RulesVersionSource = (typeof RULES_VERSION_SOURCES)[number];
