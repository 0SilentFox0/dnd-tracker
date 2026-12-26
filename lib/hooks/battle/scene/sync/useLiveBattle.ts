'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { skipToken, useQuery } from '@tanstack/react-query';

import { useBattleSceneMap } from '@/lib/hooks/battle/scene/sync/useBattleSceneMap';
import { usePusherBattleSync } from '@/lib/hooks/battle/scene/sync/usePusherBattleSync';
import { usePlanMessageToast } from '@/lib/hooks/battle/turn/usePlanMessageToast';
import { battleQueryKey, useBattle } from '@/lib/hooks/battles';
import type { BattleScene } from '@/types/api';
import type { LogLine } from '@/types/text';

/** The battle with its map, kept fresh by Pusher; its turn and plan messages go to `notify` */
export function useLiveBattle(
    { campaignId, battleId }: { campaignId: string; battleId: string },
    userId: string | null,
    {
        notify,
        text,
    }: { notify: (message: string) => void; text: (line: LogLine) => string }
) {
    const t = useTranslations('battle.notify');

    const onTurnStarted = useCallback(
        (name?: string) => {
            notify(name ? t('yourTurnNamed', { name }) : t('yourTurn'));
            navigator.vibrate?.(200);
        },
        [notify, t]
    );

    const { data: isDM = false } = useQuery({
        queryKey: battleQueryKey(campaignId, battleId),
        queryFn: skipToken,
        select: (b: BattleScene) => b.isDM === true,
    });

    const { connectionState } = usePusherBattleSync(
        campaignId,
        battleId,
        userId,
        onTurnStarted,
        isDM
    );

    const { data: rawBattle, isLoading } = useBattle(campaignId, battleId, {
        pausePolling: connectionState === 'connected',
    });

    const scene = useBattleSceneMap(campaignId, rawBattle);

    usePlanMessageToast(rawBattle?.battleLog, isDM, notify, text);

    return {
        ...scene,
        loading: isLoading || scene.loading,
        connection: connectionState,
    };
}
