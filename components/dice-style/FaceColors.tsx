'use client';

import { useTranslations } from 'next-intl';

import { ColorInput } from './ColorInput';

import { DICE_FACE_KEYS } from '@/lib/constants/dice-style';
import type { DiceStyleDraftActions } from '@/lib/hooks/account';
import type { DiceStyle } from '@/types/dice-style';

export function FaceColors({
    draft,
    actions,
}: {
    draft: DiceStyle;
    actions: DiceStyleDraftActions;
}) {
    const t = useTranslations('diceStyle.colors');

    return (
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            {DICE_FACE_KEYS.map((key) => (
                <ColorInput
                    key={key}
                    id={`dice-face-${key}`}
                    label={t('face', { sides: key })}
                    value={draft.faces[key]}
                    onChange={(hex) => actions.setFace(key, hex)}
                />
            ))}
            <ColorInput
                id="dice-ink"
                label={t('ink')}
                value={draft.ink}
                onChange={actions.setInk}
            />
            <ColorInput
                id="dice-all"
                label={t('sameForAll')}
                value={draft.faces['20']}
                onChange={actions.setAllFaces}
            />
        </div>
    );
}
