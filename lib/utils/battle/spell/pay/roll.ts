import { ParticipantSourceType } from '@/lib/constants/battle';
import type { CastSpellParams } from '@/lib/utils/battle/types/spell-process';
import type { Rng } from '@/lib/utils/common/rng';
import { LAYER_ROLL_SIDES } from '@/lib/utils/rules/magic-layers/defaults';
import { rollBonusOf } from '@/lib/utils/rules/magic-layers/roll';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant, SpellGrant } from '@/types/battle';

type Roll = NonNullable<MagicLayersRules['roll']>;

interface CastOrigin {
    isDMCast?: boolean;
    isLegendaryCast?: boolean;
    grant?: SpellGrant;
}

/** The campaign's roll a cast at `level` has to pass; only a hero's own spell, in a base without its own test */
export function layerRollDue(
    rules: Ruleset,
    caster: BattleParticipant,
    level: number,
    { isDMCast, isLegendaryCast, grant }: CastOrigin = {}
): Roll | null {
    const roll = rules.magicLayers?.roll;

    return roll &&
        level >= roll.fromLevel &&
        !isDMCast &&
        !isLegendaryCast &&
        !grant &&
        caster.basicInfo.sourceType === ParticipantSourceType.CHARACTER &&
        !ruleSystemOf(rules).magic.tested
        ? roll
        : null;
}

const enteredDie = (value: number | undefined): number | undefined =>
    value !== undefined && value >= 1 && value <= LAYER_ROLL_SIDES ? value : undefined;

/** The player rolls and neither their die nor a request for the server's one came */
export function layerRollMissing(
    params: CastSpellParams,
    caster: BattleParticipant,
    level: number
): boolean {
    return (
        !params.dryRun &&
        layerRollDue(params.rules, caster, level, params)?.rolls === 'player' &&
        !params.castTest?.serverRoll &&
        enteredDie(params.castTest?.roll) === undefined
    );
}

export function throwLayerRoll(
    rules: Ruleset,
    caster: BattleParticipant,
    level: number,
    rng: Rng,
    entered?: number
): { passed: boolean; total: number; target: number } {
    const roll = rules.magicLayers.roll!;

    const die = enteredDie(entered) ?? Math.floor(rng() * LAYER_ROLL_SIDES) + 1;

    const total = die + (rollBonusOf(rules, caster) ?? 0);

    const target = roll.atLeast + roll.perLevel * level;

    return { passed: total >= target, total, target };
}
