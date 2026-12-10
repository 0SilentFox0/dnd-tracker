'use client';

import { type RefObject, useEffect, useRef } from 'react';

import { DICE_FACE_KEYS } from '@/lib/constants/dice-style';
import type { DiceThrowSpec } from '@/lib/utils/battle/fx/dice/from-action';
import { styleDice } from '@/lib/utils/battle/fx/dice/style';
import { cryptoRandom, rollDie } from '@/lib/utils/common/dice';
import type { DieSides } from '@/types/battle-actions';
import type { DiceStyle } from '@/types/dice-style';

const SIDES = DICE_FACE_KEYS.map(Number) as DieSides[];

export const DICE_PREVIEW_DEBOUNCE_MS = 400;

export interface DicePreviewStage {
    play(spec: DiceThrowSpec): Promise<void>;
    preload(styles: readonly DiceStyle[]): void;
}

function throwOneOfEach(stage: DicePreviewStage | null, draft: DiceStyle) {
    const spec: DiceThrowSpec = {
        seed: Math.floor(cryptoRandom() * 2 ** 31),
        groups: [
            SIDES.map((sides) => ({
                sides,
                value: rollDie(sides, cryptoRandom),
            })),
        ],
    };

    void stage?.play(styleDice(spec, () => draft, '')).catch(() => undefined);
}

export function useDicePreview(
    stage: RefObject<DicePreviewStage | null>,
    draft: DiceStyle
) {
    const first = useRef(true);

    useEffect(() => {
        stage.current?.preload([draft]);

        const delay = first.current ? 0 : DICE_PREVIEW_DEBOUNCE_MS;

        first.current = false;

        const timer = setTimeout(
            () => throwOneOfEach(stage.current, draft),
            delay
        );

        return () => clearTimeout(timer);
    }, [draft, stage]);

    return { roll: () => throwOneOfEach(stage.current, draft) };
}
