'use client';

import { PlayerQuizForm } from './player/PlayerQuizForm';
import { DmQuizForm } from './DmQuizForm';

import type { DraftFormProps } from '@/components/systems/types';
import type { DraftInput } from '@/types/characters';

export function HeroDraftForm({
    campaignId,
    characterId,
    system,
    dm,
    initial,
}: DraftFormProps) {
    if (dm)
        return (
            <DmQuizForm
                campaignId={campaignId}
                characterType={dm.characterType}
                system={system}
            />
        );

    return (
        <PlayerQuizForm
            campaignId={campaignId}
            characterId={characterId}
            initial={initial as 'generate' | DraftInput | undefined}
        />
    );
}
