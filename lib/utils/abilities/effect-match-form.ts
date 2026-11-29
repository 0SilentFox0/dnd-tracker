import type { EffectMatch } from '@/lib/utils/abilities/schema';

export const MATCH_MODES = ['grant', 'condition', 'mark'] as const;

export type MatchMode = (typeof MATCH_MODES)[number];

export function matchMode(value: EffectMatch | undefined): MatchMode {
    if (value === undefined || value === 'grant') return 'grant';

    return 'condition' in value ? 'condition' : 'mark';
}

export const matchText = (value: EffectMatch | undefined): string =>
    value === undefined || value === 'grant'
        ? ''
        : (value.condition ?? value.markId ?? '');

export function buildMatch(mode: MatchMode, text: string): EffectMatch {
    if (mode === 'grant') return 'grant';

    return mode === 'condition' ? { condition: text } : { markId: text };
}
