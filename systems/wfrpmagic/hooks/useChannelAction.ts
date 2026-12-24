'use client';

import { useState } from 'react';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/systems-kit';
import { castPreviewOf } from '@/systems/wfrpmagic/rules/cast-preview';
import type { BattleParticipant } from '@/types/battle';

export function useChannelAction(
    hero: BattleParticipant,
    { onClose, onDone }: { onClose: () => void; onDone?: () => void }
) {
    const { battle } = useBattleSceneData();

    const {
        actions: { system: channel },
    } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const [error, setError] = useState<string>();

    const preview = castPreviewOf(hero, battle.rules);

    const close = () => {
        setError(undefined);
        onClose();
    };

    const send = async (roll?: number) => {
        setError(undefined);

        try {
            await channel.mutateAsync({
                action: 'channel',
                body: {
                    participantId: hero.basicInfo.id,
                    ...(roll === undefined
                        ? { serverRoll: true as const }
                        : { roll }),
                },
            });
            onClose();
            onDone?.();
        } catch (e) {
            setError(e instanceof Error ? e.message : undefined);
        }
    };

    const view = {
        pending: isSystemActionPending(status, 'channel'),
        error,
        target: preview?.channelTarget ?? 0,
        banked: preview?.channelled ?? 0,
    };

    const actions = {
        close,
        roll: (roll: number) => send(roll),
        auto: () => send(),
    };

    return { view, actions };
}
