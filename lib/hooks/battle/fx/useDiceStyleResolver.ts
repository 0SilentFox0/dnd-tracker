'use client';

import { useCallback, useMemo } from 'react';

import { useCampaignDiceStyles } from '@/lib/hooks/account';
import { useBattleSceneData } from '@/lib/hooks/battle/scene/context/useBattleScene';
import type { DiceThrowSpec } from '@/lib/utils/battle/fx/dice';
import { styleDice } from '@/lib/utils/battle/fx/dice';
import { diceOwnerResolver } from '@/lib/utils/dice-style';
import type { DiceStyle } from '@/types/media/dice-style';

export function useDiceStyleResolver() {
    const { campaignId, battle } = useBattleSceneData();

    const { data } = useCampaignDiceStyles(campaignId);

    const { initiativeOrder } = battle;

    const resolve = useMemo(
        () => diceOwnerResolver(initiativeOrder, data),
        [initiativeOrder, data]
    );

    const styled = useCallback(
        (spec: DiceThrowSpec, actorId: string) =>
            styleDice(spec, resolve, actorId),
        [resolve]
    );

    const styles = useMemo<readonly DiceStyle[]>(
        () => (data ? Object.values(data.styles) : []),
        [data]
    );

    return { styled, styles };
}
