import { withScales } from '@/lib/utils/abilities/build/scales';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

const base: Ruleset = DEFAULT_RULES;

/** Numbers and names no other part of a battle has, so a search of an answer proves a leak */
export const SECRET = /doom|Gloomtide|(?<![\d.])(37|83|97|46|120)(?![\d.])|-91/;

export function scaleRules(
    visibleTo: 'all' | 'allies' | 'dm' = 'dm',
    over: Record<string, unknown> = {},
    change: 'spend' | 'gain' = 'spend'
): Ruleset {
    return {
        ...base,
        scales: {
            ...base.scales,
            list: [
                ScaleSchema.parse({
                    id: 'doom',
                    name: 'Gloomtide',
                    enabled: true,
                    color: SCALE_COLORS[0],
                    appliesTo: 'all',
                    min: -91,
                    max: 97,
                    start: 83,
                    visibleTo,
                    keep: 'always',
                    recovery: [],
                    fear: false,
                    thresholds: [],
                    ...over,
                }),
            ],
        },
        magicLayers: {
            ...base.magicLayers,
            payment: 'scale',
            scale: { id: 'doom', change },
            prices: Array(9).fill(37),
        },
    };
}

export function scaleHero(
    p: BattleParticipant,
    rules: Ruleset
): BattleParticipant {
    return withMagicLayer(withScales(p, {}, rules, 'heroes'), {
        rules,
        stored: null,
    });
}
