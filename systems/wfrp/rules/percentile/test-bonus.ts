import type { CharacteristicKey } from '../characteristics/constants';
import { type ModeSources, resolveModeSources } from './advantage';
import {
    DIFFICULTY_KEYS,
    DIFFICULTY_SL,
    type DifficultyKey,
} from './difficulty';
import { situationMatches } from './test-groups';

import {
    castValueOr,
    collectModifiers,
    countMarks,
    feetBetween,
    type Ruleset,
} from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

export { WFRP_TEST_GROUPS } from './test-groups';

export interface WfrpTestRef {
    skill?: string;
    spec?: string;
    characteristic: CharacteristicKey;
    groups?: readonly string[];
    situations?: readonly string[];
    opponentId?: string;
}

export interface WfrpTestBonus {
    sl: number;
    modes: ModeSources;
    difficultyStep: number;
    unitsSl: boolean;
}

export const COOL_REF: WfrpTestRef = { skill: 'cool', characteristic: 'wp' };

export const FEAR_REF: WfrpTestRef = { ...COOL_REF, groups: ['fear'] };

export const DODGE_REF: WfrpTestRef = { skill: 'dodge', characteristic: 'ag' };

export const mergeModes = (a: ModeSources, b: ModeSources): ModeSources => ({
    advantage: (a.advantage ?? 0) + (b.advantage ?? 0),
    disadvantage: (a.disadvantage ?? 0) + (b.disadvantage ?? 0),
});

/** `*` catches every test, `skill` catches every spec of it, `skill:spec` one spec; a characteristic key or a group key is matched too */
export function testKeyMatches(key: string, ref: WfrpTestRef): boolean {
    if (key === '*') return true;

    const [skill, spec] = key.split(':');

    if (spec !== undefined) return ref.skill === skill && ref.spec === spec;

    return (
        ref.skill === skill ||
        ref.characteristic === skill ||
        !!ref.groups?.includes(skill)
    );
}

type TestModEffect = Extract<WfrpEffect, { kind: 'wfrpTestMod' }>;

interface TestBonusGeo {
    map?: BattleMapConfig | null;
    rules: Ruleset;
}

const isAura = (e: TestModEffect) =>
    e.target === 'allAllies' || e.target === 'allEnemies';

/** Auras with the same test key never stack: the worst one for the bearer counts (canon p358) */
function dedupeAuras(
    found: { effect: TestModEffect; sl: number }[]
): TestModEffect[] {
    const worst = new Map<string, { effect: TestModEffect; sl: number }>();

    const plain: TestModEffect[] = [];

    for (const f of found) {
        if (!isAura(f.effect)) {
            plain.push(f.effect);

            continue;
        }

        const kept = worst.get(f.effect.test);

        if (!kept || f.sl < kept.sl) worst.set(f.effect.test, f);
    }

    return [...plain, ...[...worst.values()].map((w) => w.effect)];
}

export function wfrpTestBonus(
    ps: BattleParticipant[],
    id: string | undefined,
    ref: WfrpTestRef,
    geo?: TestBonusGeo
): WfrpTestBonus {
    const out: WfrpTestBonus = {
        sl: 0,
        modes: { advantage: 0, disadvantage: 0 },
        difficultyStep: 0,
        unitsSl: false,
    };

    let advantage = 0;

    let disadvantage = 0;

    if (id === undefined) return out;

    const { entries } = collectModifiers(ps, id, { systemKind: 'wfrpTestMod' });

    const bearer = ps.find((p) => p.basicInfo.id === id);

    const found: { effect: TestModEffect; sl: number }[] = [];

    for (const e of entries) {
        const effect = e.effect as TestModEffect | undefined;

        if (
            !effect ||
            !testKeyMatches(effect.test, ref) ||
            !situationMatches(effect.when, ref) ||
            (ref.spec !== undefined && effect.exceptSpec?.includes(ref.spec))
        )
            continue;

        if (
            effect.vsMark !== undefined &&
            countMarks(
                ps.find((p) => p.basicInfo.id === ref.opponentId),
                effect.vsMark,
                e.ownerId ?? ''
            ) === 0
        )
            continue;

        const owner = ps.find((p) => p.basicInfo.id === e.ownerId);

        if (effect.rangeFt !== undefined && owner !== bearer) {
            const feet =
                owner && bearer && geo
                    ? feetBetween(owner, bearer, geo.map, geo.rules)
                    : null;

            if (
                feet === null ||
                !owner ||
                feet > castValueOr(effect.rangeFt, owner, [5, 600])
            )
                continue;
        }

        found.push({
            effect,
            sl:
                effect.sl === undefined || !bearer
                    ? 0
                    : castValueOr(effect.sl, bearer, [-6, 6]),
        });
    }

    for (const effect of dedupeAuras(found)) {
        out.sl +=
            effect.sl === undefined || !bearer
                ? 0
                : castValueOr(effect.sl, bearer, [-6, 6]);
        out.difficultyStep += effect.difficultyStep ?? 0;

        if (effect.unitsSl) out.unitsSl = true;

        if (effect.advantage === 'advantage') advantage += 1;
        else if (effect.advantage === 'disadvantage') disadvantage += 1;
    }

    out.modes = { advantage, disadvantage };

    return out;
}

/** SL a test modifier is worth on a test of the given difficulty */
export const bonusSlOf = (
    bonus: Pick<WfrpTestBonus, 'sl' | 'difficultyStep'>,
    base: DifficultyKey = 'challenging'
): number => bonus.sl + difficultyStepSl(base, bonus.difficultyStep);

/** What talents, spells and auras give a combat test made outside an attack, merged with the tester's own modes */
export function combatTestEdge(
    ps: BattleParticipant[],
    p: BattleParticipant,
    ref: WfrpTestRef & { difficulty?: DifficultyKey },
    geo: TestBonusGeo,
    own: ModeSources = {}
) {
    const bonus = wfrpTestBonus(
        ps,
        p.basicInfo.id,
        { ...ref, groups: ['inCombat'] },
        geo
    );

    const { mode, slMod } = resolveModeSources(mergeModes(own, bonus.modes));

    return {
        mode,
        sl: bonusSlOf(bonus, ref.difficulty) + slMod,
        ...(bonus.unitsSl && { unitsSl: true as const }),
    };
}

/** SL delta of moving the difficulty `step` rungs easier (positive) or harder, clamped to the scale */
export function difficultyStepSl(base: DifficultyKey, step: number): number {
    if (step === 0) return 0;

    const at = DIFFICULTY_KEYS.indexOf(base);

    const to = clamp(at - step, 0, DIFFICULTY_KEYS.length - 1);

    return DIFFICULTY_SL[DIFFICULTY_KEYS[to]] - DIFFICULTY_SL[base];
}
