import type { ZodType } from 'zod';

import { MAP_BIOMES } from '@/lib/constants/battle/map-biomes';
import { isRecord } from '@/lib/utils/common/records/is-record';
import {
    WfrpAdvanceModSchema,
    WfrpAttackModFloorSchema,
    WfrpConditionGuardSchema,
    WfrpDamageBonusSchema,
    WfrpFearlessSchema,
    WfrpFortuneMaxSchema,
    WfrpSessionPowerSchema,
    WfrpSpellPickSchema,
    WfrpWeaponFlawSchema,
} from '@/systems/wfrp/rules/abilities/effects-talent';
import {
    WfrpCastModSchema,
    WfrpDowntimeModSchema,
    WfrpRerollSchema,
    WfrpSpellListSchema,
    WfrpTestModSchema,
} from '@/systems/wfrp/rules/ability-effects';
import { CHAR_STATS } from '@/systems/wfrp/rules/characteristics/char-stat-keys';
import { TALENT_KINDS } from '@/systems/wfrp/rules/traits/kinds';

export const FEAT_STATS: readonly string[] = [
    'attackBonus',
    'maxHp',
    'initiative',
    'speed',
    ...Object.values(CHAR_STATS),
];

type Check = (effect: Record<string, unknown>) => string | null;

const bySchema =
    (schema: ZodType): Check =>
    (effect) => {
        const parsed = schema.safeParse(effect);

        if (parsed.success) return null;

        return parsed.error.issues
            .map((i) => `${i.path.join('.') || 'effect'} ${i.message}`)
            .join('; ');
    };

const anyOf: Check = () => null;

/** Effect kinds a feat may carry on a wfrp hero, each with its own validity check */
const FEAT_EFFECT_CHECKS: Record<string, Check> = {
    note: anyOf,
    wfrpPassion: anyOf,
    wfrpPsychology: anyOf,
    wfrpTalent: (e) =>
        (TALENT_KINDS as readonly unknown[]).includes(e.talent)
            ? null
            : `unknown talent "${String(e.talent)}"`,
    wfrpTestMod: bySchema(WfrpTestModSchema),
    wfrpCastMod: bySchema(WfrpCastModSchema),
    wfrpSpellList: bySchema(WfrpSpellListSchema),
    wfrpDowntimeMod: bySchema(WfrpDowntimeModSchema),
    wfrpConditionGuard: bySchema(WfrpConditionGuardSchema),
    wfrpAttackModFloor: bySchema(WfrpAttackModFloorSchema),
    wfrpWeaponFlaw: bySchema(WfrpWeaponFlawSchema),
    wfrpDamageBonus: bySchema(WfrpDamageBonusSchema),
    wfrpFearless: bySchema(WfrpFearlessSchema),
    wfrpAdvanceMod: bySchema(WfrpAdvanceModSchema),
    wfrpSpellPick: bySchema(WfrpSpellPickSchema),
    wfrpSessionPower: bySchema(WfrpSessionPowerSchema),
    wfrpFortuneMax: bySchema(WfrpFortuneMaxSchema),
    wfrpReroll: bySchema(WfrpRerollSchema),
    flag: (e) =>
        e.flag === 'sense' ||
        (e.flag === 'ignoreDifficultTerrain' &&
            (MAP_BIOMES as readonly unknown[]).includes(e.terrain))
            ? null
            : 'only the sense flag and ignoreDifficultTerrain with a terrain are allowed',
    modifyStat: (e) =>
        typeof e.stat === 'string' && FEAT_STATS.includes(e.stat)
            ? null
            : `only modifyStat on ${FEAT_STATS.join('/')}`,
};

export const FEAT_EFFECT_KINDS = Object.keys(FEAT_EFFECT_CHECKS);

/** `null` when the effect is allowed in a feat, otherwise the reason */
export function featEffectIssue(effect: unknown): string | null {
    const e = isRecord(effect) ? effect : {};

    const check =
        typeof e.kind === 'string' ? FEAT_EFFECT_CHECKS[e.kind] : undefined;

    if (!check)
        return `effect kind "${String(e.kind)}" is not allowed, expected one of ${FEAT_EFFECT_KINDS.join('/')}`;

    const issue = check(e);

    return issue && `${String(e.kind)}: ${issue}`;
}
