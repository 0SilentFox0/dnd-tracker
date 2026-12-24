import {
    type CoinAmount,
    parseStatus,
    STATUS_COIN,
} from '../careers/status';
import { bonus, skillTarget } from '../characteristics/derive';
import type { Characteristics } from '../characteristics/keys';
import { EDITION_PROFILES, type EditionProfile } from '../edition/profiles';
import type { TestOutcome } from '../percentile/resolve';
import { difficultyStepSl, type WfrpTestRef } from '../percentile/test-bonus';
import { parseSkillAdvanceKey } from '../skills/catalog';
import {
    CANON_INCOME_DIFFICULTY,
    ENDEAVOUR_DIFFICULTY,
    TEND_DAYS_PER_SL,
    TEND_HEAL_PER_SL,
    TRAIN_DISCOUNT_BASE,
    TRAIN_DISCOUNT_PER_SL,
} from './constants';
import { healEndeavourWounds } from './heal';
import { rollIncome } from './income';
import { type DowntimeMods, downtimeModsOf } from './mods';
import { rollDowntimeTest } from './roll';
import type { Endeavour, TrainingCredit } from './types';

import { rollDice } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ability } from '@/types/abilities';

export type EndeavourCtx = {
    characteristics: Characteristics;
    status?: string | null;
    rng: Rng;
    presetRoll?: number;
    edition?: EditionProfile;
    /** The career's Earning Skill, used by canon Income instead of the picked skill (p199) */
    earningSkill?: string;
    mods?: DowntimeMods;
};

export type EndeavourOutcome = {
    test?: TestOutcome;
    coins?: CoinAmount;
    training?: TrainingCredit;
    tend?: { patientId: string; heal: number; days: number };
    /** Wounds a fumbled Heal inflicts on the patient (floor applied by the planner) */
    tendFumble?: { patientId: string; wounds: number };
};

type SkillRef = { key: string; spec?: string };

// the best trained skill among the base one and the talents' alternatives
const bestEarning = (
    base: SkillRef,
    c: Characteristics,
    alt: readonly string[]
): SkillRef => {
    let best = base;

    let bestTarget = skillTarget(c, base.key, base.spec);

    for (const key of alt) {
        const ref = parseSkillAdvanceKey(key);

        const t = ref && skillTarget(c, ref.key, ref.spec);

        if (
            ref &&
            t?.trained &&
            (!bestTarget?.trained || t.target > bestTarget.target)
        ) {
            best = ref;
            bestTarget = t;
        }
    }

    return best;
};

const skillOf = (
    e: Endeavour,
    c: Characteristics,
    earning?: string,
    mods?: DowntimeMods
): SkillRef | null => {
    switch (e.kind) {
        case 'earn': {
            const base: SkillRef | null = earning
                ? parseSkillAdvanceKey(earning)
                : e.params.skill === 'trade'
                  ? { key: 'trade', spec: e.params.spec }
                  : { key: 'charm' };

            return base && mods?.altSkills.length
                ? bestEarning(base, c, mods.altSkills)
                : base;
        }
        case 'train':
            return { key: 'research' };
        case 'tend':
            return { key: 'heal' };
        default:
            return null;
    }
};

/** The test reference of the skill actually rolled (base, or the best alt when `mods` carry any) */
export function endeavourRef(
    e: Endeavour,
    c: Characteristics,
    earningSkill?: string,
    mods?: DowntimeMods
): WfrpTestRef | null {
    const skill = skillOf(e, c, earningSkill, mods);

    const t = skill && skillTarget(c, skill.key, skill.spec);

    return skill && t
        ? {
              skill: skill.key,
              spec: skill.spec,
              characteristic: t.characteristic,
              ...(e.kind === 'earn' &&
                  skill.key === 'charm' && { situations: ['begging'] }),
          }
        : null;
}

export function endeavourMods(
    abilities: readonly Ability[] | undefined,
    e: Endeavour,
    c: Characteristics,
    earningSkill?: string
): DowntimeMods | undefined {
    if (!abilities?.length) return undefined;

    const ref = endeavourRef(e, c, earningSkill);

    if (!ref) return undefined;

    const first = downtimeModsOf(abilities, e, ref);

    if (!first.altSkills.length) return first;

    const chosen = endeavourRef(e, c, earningSkill, first);

    if (
        !chosen ||
        (chosen.skill === ref.skill && chosen.spec === ref.spec)
    )
        return first;

    return {
        ...downtimeModsOf(abilities, e, chosen),
        altSkills: first.altSkills,
    };
}

export function validateEndeavour(
    e: Endeavour,
    c: Characteristics,
    earningSkill?: string,
    mods?: DowntimeMods
): 'SKILL_UNTRAINED' | null {
    const skill = skillOf(e, c, earningSkill, mods);

    if (!skill) return null;

    const t = skillTarget(c, skill.key, skill.spec);

    return !t || !t.trained ? 'SKILL_UNTRAINED' : null;
}

export function resolveEndeavour(
    e: Endeavour,
    ctx: EndeavourCtx
): EndeavourOutcome {
    const model = ctx.edition ?? EDITION_PROFILES.legacy;

    const canon = model.downtimeModel === 'canon5e';

    const { mods } = ctx;

    const skill = skillOf(
        e,
        ctx.characteristics,
        canon ? ctx.earningSkill : undefined,
        mods
    );

    const t = skill && skillTarget(ctx.characteristics, skill.key, skill.spec);

    if (!skill || !t) return {};

    const difficulty =
        canon && e.kind === 'earn'
            ? CANON_INCOME_DIFFICULTY
            : ENDEAVOUR_DIFFICULTY;

    const { test, passed } = rollDowntimeTest(
        t.target,
        ctx.rng,
        ctx.presetRoll,
        {
            difficulty,
            slModel: model.slModel,
            doubles: canon && e.kind === 'tend',
            ...(mods && {
                mode: mods.mode,
                slBonus:
                    mods.sl + difficultyStepSl(difficulty, mods.difficultyStep),
                unitsSl: mods.unitsSl,
            }),
        }
    );

    const bonusCoins = passed && e.kind === 'earn' ? (mods?.coins ?? 0) : 0;

    const mult = mods?.coinsMult ?? 1;

    if (canon && e.kind === 'tend' && test.outcome === 'fumble')
        return {
            test,
            tendFumble: {
                patientId: e.params.patientId,
                wounds: rollDice('1d10', ctx.rng),
            },
        };

    if (canon && e.kind === 'earn') {
        const coins = rollIncome(parseStatus(ctx.status), passed, ctx.rng);

        const total = {
            ...coins,
            amount: (coins.amount + bonusCoins) * (passed ? mult : 1),
        };

        return { test, ...(total.amount > 0 ? { coins: total } : {}) };
    }

    if (!passed) return { test };

    const sl = Math.max(1, test.sl);

    switch (e.kind) {
        case 'earn': {
            const status = parseStatus(ctx.status);

            return {
                test,
                coins: {
                    coin: STATUS_COIN[status.tier],
                    amount: (sl * status.level + bonusCoins) * mult,
                },
            };
        }
        case 'train':
            return {
                test,
                training: {
                    kind: e.params.kind,
                    key: e.params.key,
                    discount:
                        TRAIN_DISCOUNT_BASE + test.sl * TRAIN_DISCOUNT_PER_SL,
                },
            };
        case 'tend':
            return {
                test,
                tend: {
                    patientId: e.params.patientId,
                    heal: canon
                        ? healEndeavourWounds(
                              bonus(ctx.characteristics, 'int'),
                              test.sl
                          )
                        : sl * TEND_HEAL_PER_SL,
                    days: sl * TEND_DAYS_PER_SL,
                },
            };
        default:
            return { test };
    }
}
