'use client';

import { useMemo, useState } from 'react';

import { jsonEqual } from '@/lib/utils/common/records/stable-stringify';
import { applyPreset } from '@/lib/utils/dice-style';
import type {
    DiceFaceKey,
    DiceMaterial,
    DicePresetId,
    DiceStyle,
} from '@/types/media/dice-style';

export function useDiceStyleDraft(initial: DiceStyle) {
    const [base, setBase] = useState(initial);

    const [draft, setDraft] = useState(initial);

    const custom = (patch: (d: DiceStyle) => Partial<DiceStyle>) =>
        setDraft((d) => ({ ...d, ...patch(d), preset: null }));

    const actions = useMemo(
        () => ({
            pickPreset: (id: DicePresetId) => setDraft(applyPreset(id)),
            setFace: (key: DiceFaceKey, hex: string) =>
                custom((d) => ({ faces: { ...d.faces, [key]: hex } })),
            setAllFaces: (hex: string) =>
                custom(() => ({
                    faces: {
                        '4': hex,
                        '6': hex,
                        '8': hex,
                        '10': hex,
                        '12': hex,
                        '20': hex,
                    },
                })),
            setInk: (ink: string) => custom(() => ({ ink })),
            setMaterial: (material: DiceMaterial) =>
                custom(() => ({ material })),
            setImage: (imageUrl: string | null) =>
                setDraft((d) => ({ ...d, imageUrl })),
            setImageOpacity: (imageOpacity: number) =>
                setDraft((d) => ({ ...d, imageOpacity })),
            reset: (next: DiceStyle) => {
                setBase(next);
                setDraft(next);
            },
        }),
        []
    );

    const dirty = useMemo(() => !jsonEqual(draft, base), [draft, base]);

    return { draft, dirty, actions };
}

export type DiceStyleDraftActions = ReturnType<
    typeof useDiceStyleDraft
>['actions'];
