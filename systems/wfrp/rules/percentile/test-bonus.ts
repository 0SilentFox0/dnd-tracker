import type { CharacteristicKey } from '../characteristics/keys';
import type { ModeSources } from './advantage';
import {
    DIFFICULTY_KEYS,
    DIFFICULTY_SL,
    type DifficultyKey,
} from './difficulty';

import { castValueOr, collectModifiers } from '@/lib/utils/battle/kit';
import { clamp } from '@/lib/utils/common/clamp';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';

export const WFRP_TEST_GROUPS = { magick: 'magick' } as const;

export interface WfrpTestRef {
    skill?: string;
    spec?: string;
    characteristic: CharacteristicKey;
    groups?: readonly string[];
}

export interface WfrpTestBonus {
    sl: number;
    modes: ModeSources;
    difficultyStep: number;
}

export const COOL_REF: WfrpTestRef = { skill: 'cool', characteristic: 'wp' };

export const DODGE_REF: WfrpTestRef = { skill: 'dodge', characteristic: 'ag' };

export const mergeModes = (a: ModeSources, b: ModeSources): ModeSources => ({
    advantage: (a.advantage ?? 0) + (b.advantage ?? 0),
    disadvantage: (a.disadvantage ?? 0) + (b.disadvantage ?? 0),
});

/** `skill` catches every spec of it, `skill:spec` one spec; a characteristic key or a group key is matched too */
export function testKeyMatches(key: string, ref: WfrpTestRef): boolean {
    const [skill, spec] = key.split(':');

    if (spec !== undefined) return ref.skill === skill && ref.spec === spec;

    return (
        ref.skill === skill ||
        ref.characteristic === skill ||
        !!ref.groups?.includes(skill)
    );
}

export function wfrpTestBonus(
    ps: BattleParticipant[],
    id: string | undefined,
    ref: WfrpTestRef
): WfrpTestBonus {
    const out: WfrpTestBonus = {
        sl: 0,
        modes: { advantage: 0, disadvantage: 0 },
        difficultyStep: 0,
    };

    let advantage = 0;

    let disadvantage = 0;

    if (id === undefined) return out;

    const { entries } = collectModifiers(ps, id, { systemKind: 'wfrpTestMod' });

    const bearer = ps.find((p) => p.basicInfo.id === id);

    for (const e of entries) {
        const effect = e.effect as
            | Extract<WfrpEffect, { kind: 'wfrpTestMod' }>
            | undefined;

        if (!effect || !testKeyMatches(effect.test, ref)) continue;

        out.sl +=
            effect.sl === undefined || !bearer
                ? 0
                : castValueOr(effect.sl, bearer, [-6, 6]);
        out.difficultyStep += effect.difficultyStep ?? 0;

        if (effect.advantage === 'advantage') advantage += 1;
        else if (effect.advantage === 'disadvantage') disadvantage += 1;
    }

    out.modes = { advantage, disadvantage };

    return out;
}

/** SL delta of moving the difficulty `step` rungs easier (positive) or harder, clamped to the scale */
export function difficultyStepSl(base: DifficultyKey, step: number): number {
    if (step === 0) return 0;

    const at = DIFFICULTY_KEYS.indexOf(base);

    const to = clamp(at - step, 0, DIFFICULTY_KEYS.length - 1);

    return DIFFICULTY_SL[DIFFICULTY_KEYS[to]] - DIFFICULTY_SL[base];
}
