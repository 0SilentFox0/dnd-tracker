'use client';

import { useEffect, useMemo, useRef } from 'react';

import type {
    BattleSceneData,
    BattleSceneIntents,
} from '@/lib/hooks/battle/types';
import {
    participantAttackIntent,
    type ParticipantClickScene,
} from '@/lib/utils/battle/flows';
import { pickClick } from '@/lib/utils/battle/interaction';
import type { LogLine } from '@/types/text';

export interface ParticipantClickInput
    extends Omit<ParticipantClickScene, 'attackReady'> {
    intents: Pick<
        BattleSceneIntents,
        'attackReady' | 'mapPick' | 'requestAttack'
    >;
    select(id: string | null): void;
    notify(reason: LogLine): void;
}

/** An open aim takes the click whole: a selection made now would open its details later, over the dice */
function pickedByAim(
    { intents: { mapPick }, notify }: ParticipantClickInput,
    id: string
): boolean {
    if (!mapPick) return false;

    const click = pickClick(mapPick, id);

    if (click.kind === 'pick') mapPick.onPick(id);
    else if (click.kind === 'reject') notify(click.reason);

    return true;
}

/** `clickParticipant` may start an attack (the lists), `openParticipant` never does (the initiative track). Both keep their identity. */
export function useParticipantClick(input: ParticipantClickInput | null): Pick<BattleSceneData, 'clickParticipant' | 'openParticipant'> {
    const latest = useRef(input);

    useEffect(() => {
        latest.current = input;
    });

    return useMemo(
        () => ({
            clickParticipant(id) {
                const l = latest.current;

                if (!l || pickedByAim(l, id)) return;

                const { attackReady, requestAttack } = l.intents;

                const res = participantAttackIntent({ ...l, attackReady }, id);

                if (!res) l.select(id);
                else if ('intent' in res) requestAttack(res.intent);
                else {
                    l.select(id);
                    l.notify(res.reason);
                }
            },
            openParticipant(id) {
                const l = latest.current;

                if (l && !pickedByAim(l, id)) l.select(id);
            },
        }),
        []
    );
}
