import { textRef } from '@/lib/utils/battle/kit';
import type {
    ResistTestCtx,
    ResistTestResult,
} from '@/lib/utils/rules/systems/types';
import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_ADVANCE_KEY_RE,
} from '@/systems/wfrp/rules/characteristics/constants';
import {
    skillTarget,
    value,
} from '@/systems/wfrp/rules/characteristics/derive';
import { participantChars } from '@/systems/wfrp/rules/combat/participant';
import {
    selfModes,
    selfSlMod,
    selfTestMod,
} from '@/systems/wfrp/rules/conditions/test-mod';
import { editionOf } from '@/systems/wfrp/rules/edition';
import { resolveModeSources } from '@/systems/wfrp/rules/percentile/advantage';
import {
    DIFFICULTY_SL,
    type DifficultyKey,
} from '@/systems/wfrp/rules/percentile/difficulty';
import { resolvePercentileTest } from '@/systems/wfrp/rules/percentile/resolve';
import {
    bonusSlOf,
    WFRP_TEST_GROUPS,
    wfrpTestBonus,
    type WfrpTestRef,
} from '@/systems/wfrp/rules/percentile/test-bonus';
import { skillDef } from '@/systems/wfrp/rules/skills/catalog';
import type { BattleParticipant } from '@/types/battle';

const isCharacteristic = (key: string): key is CharacteristicKey =>
    (CHARACTERISTIC_KEYS as readonly string[]).includes(key);

function resolveTest(
    target: BattleParticipant,
    participants: readonly BattleParticipant[],
    key: string
): { target: number; ref: WfrpTestRef; skill?: string } | null {
    const chars = participantChars(target, [...participants]);

    if (isCharacteristic(key))
        return {
            target: value(chars, key),
            ref: { characteristic: key },
        };

    if (!SKILL_ADVANCE_KEY_RE.test(key)) return null;

    const [skill, spec] = key.split(':');

    const found = skillTarget(chars, skill, spec);

    if (!found) return null;

    return {
        target: found.target,
        skill,
        ref: {
            skill,
            ...(spec && { spec }),
            characteristic: skillDef(skill)?.characteristic ?? 'wp',
        },
    };
}

export function wfrpResistTest(ctx: ResistTestCtx): ResistTestResult {
    const { target, participants, rules } = ctx;

    const name = target.basicInfo.name;

    const difficulty = ctx.difficulty ?? 'average';

    const resolved = resolveTest(target, participants, ctx.test);

    if (!resolved || !(difficulty in DIFFICULTY_SL))
        return {
            passed: false,
            lines: [
                textRef('wfrpMagic.log.resistTestUnknown', {
                    name,
                    test: ctx.test,
                }),
            ],
        };

    const edition = editionOf(rules);

    const bonus = wfrpTestBonus(
        [...participants],
        target.basicInfo.id,
        {
            ...resolved.ref,
            groups: [WFRP_TEST_GROUPS.resistMagic],
            opponentId: ctx.caster.basicInfo.id,
            ...(resolved.skill === 'cool' && {
                situations: ['resistInfluence'],
            }),
        },
        { rules, map: ctx.map }
    );

    const modeOf = resolveModeSources({
        advantage: bonus.modes.advantage,
        disadvantage:
            (selfModes(target, 'test', edition, resolved.skill).disadvantage ??
                0) + (bonus.modes.disadvantage ?? 0),
    });

    const slPenalty = ctx.slPenaltyPer
        ? Math.floor(Math.max(0, ctx.castSl) / ctx.slPenaltyPer)
        : 0;

    const slModifier =
        DIFFICULTY_SL[difficulty as DifficultyKey] -
        slPenalty +
        bonusSlOf(bonus, difficulty as DifficultyKey) +
        selfSlMod(target, edition) +
        modeOf.slMod;

    const r = resolvePercentileTest({
        target: resolved.target + selfTestMod(target, 'test', edition),
        slModifier,
        doubles: false,
        slModel: edition.slModel,
        mode: modeOf.mode,
        unitsSl: bonus.unitsSl,
        rng: ctx.rng,
        presetRoll: ctx.presetRoll,
    });

    const succeeded = r.outcome === 'success' || r.outcome === 'critical';

    const passed = ctx.opposed ? r.sl >= ctx.castSl : succeeded;

    return {
        passed,
        lines: [
            textRef('wfrpMagic.log.resistTest', {
                name,
                roll: r.roll,
                target: r.target,
                sl: r.sl,
                outcome: passed ? 'success' : 'fail',
            }),
        ],
    };
}
