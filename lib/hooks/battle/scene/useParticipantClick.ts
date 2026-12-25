'use client';

import { useCallback, useEffect, useRef } from 'react';

import type { BattleSceneIntents } from '@/lib/hooks/battle/types';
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

export function useParticipantClick(
    input: ParticipantClickInput | null
): (id: string) => void {
    const latest = useRef(input);

    useEffect(() => {
        latest.current = input;
    });

    return useCallback((id: string) => {
        const l = latest.current;

        if (!l) return;

        const { attackReady, mapPick, requestAttack } = l.intents;

        if (mapPick) {
            const click = pickClick(mapPick, id);

            if (click.kind === 'pick') return mapPick.onPick(id);

            l.select(id);

            if (
                click.kind === 'reject' &&
                mapPick.targets.some((t) => t.id === id)
            )
                l.notify(click.reason);

            return;
        }

        const res = participantAttackIntent({ ...l, attackReady }, id);

        if (!res) l.select(id);
        else if ('intent' in res) requestAttack(res.intent);
        else {
            l.select(id);
            l.notify(res.reason);
        }
    }, []);
}
