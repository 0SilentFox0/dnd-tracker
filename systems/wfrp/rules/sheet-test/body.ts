import {
    CHARACTERISTIC_KEYS,
    type CharacteristicKey,
    SKILL_KEY_RE,
    SPEC_RE,
} from '../characteristics/constants';
import { DIFFICULTY_KEYS, type DifficultyKey } from '../percentile/difficulty';
import type { WfrpTestRef } from '../percentile/test-bonus';
import { skillDef } from '../skills/catalog';

import type { SheetRollBody } from '@/types/characters/sheet-rolls';

export type WfrpTestBody = {
    kind: 'test';
    difficulty?: DifficultyKey;
} & ({ characteristic: CharacteristicKey } | { skill: string; spec?: string });

export function acceptsWfrpSheetTest(
    body: SheetRollBody
): body is WfrpTestBody & SheetRollBody {
    if (body.kind !== 'test') return false;

    if (
        body.difficulty !== undefined &&
        !(DIFFICULTY_KEYS as readonly string[]).includes(body.difficulty)
    )
        return false;

    if ('characteristic' in body)
        return (CHARACTERISTIC_KEYS as readonly string[]).includes(
            body.characteristic
        );

    return (
        SKILL_KEY_RE.test(body.skill) &&
        (body.spec === undefined || SPEC_RE.test(body.spec))
    );
}

export function refOf(body: WfrpTestBody, situations?: string[]): WfrpTestRef {
    const declared = situations?.length ? { situations } : {};

    if ('characteristic' in body)
        return { characteristic: body.characteristic, ...declared };

    return {
        skill: body.skill,
        ...(body.spec && { spec: body.spec }),
        characteristic: skillDef(body.skill)?.characteristic ?? 'wp',
        ...declared,
    };
}
