'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ColorInput } from './ColorInput';

import { SwitchField } from '@/components/ui/switch-field';
import { DICE_FACE_KEYS } from '@/lib/constants/media/dice-style';
import type { DiceStyleDraftActions } from '@/lib/hooks/account';
import type { DiceStyle } from '@/types/media/dice-style';

export function FaceColors({
    draft,
    actions,
}: {
    draft: DiceStyle;
    actions: DiceStyleDraftActions;
}) {
    const t = useTranslations('diceStyle.colors');

    const allEqual = DICE_FACE_KEYS.every(
        (k) => draft.faces[k] === draft.faces['20']
    );

    const [same, setSame] = useState(allEqual);

    const [seenPreset, setSeenPreset] = useState(draft.preset);

    if (seenPreset !== draft.preset) {
        setSeenPreset(draft.preset);
        setSame(allEqual);
    }

    const onSame = (on: boolean) => {
        setSame(on);

        if (on) actions.setAllFaces(draft.faces['20']);
    };

    return (
        <div className="space-y-6">
            <SwitchField
                id="dice-same-color"
                label={t('sameForAll')}
                checked={same}
                onCheckedChange={onSame}
            />
            <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
                {same ? (
                    <ColorInput
                        id="dice-all"
                        label={t('allFaces')}
                        value={draft.faces['20']}
                        onChange={actions.setAllFaces}
                    />
                ) : (
                    DICE_FACE_KEYS.map((key) => (
                        <ColorInput
                            key={key}
                            id={`dice-face-${key}`}
                            label={t('face', { sides: key })}
                            value={draft.faces[key]}
                            onChange={(hex) => actions.setFace(key, hex)}
                            sides={key}
                        />
                    ))
                )}
                <ColorInput
                    id="dice-ink"
                    label={t('ink')}
                    value={draft.ink}
                    onChange={actions.setInk}
                />
            </div>
        </div>
    );
}
