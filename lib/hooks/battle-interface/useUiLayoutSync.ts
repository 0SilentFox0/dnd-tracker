'use client';

import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { uiLayoutKeys } from './keys';

import { getUiLayout } from '@/lib/api/battle-interface';
import { useReturnAfterHidden } from '@/lib/hooks/common/device/useReturnAfterHidden';
import {
    usePusherChannel,
    usePusherConnection,
} from '@/lib/hooks/common/usePusherChannel';
import { BATTLE_UI_EVENT } from '@/lib/pusher/channels';
import type { UiLayoutView } from '@/types/battle/interface';

const isView = (data: unknown): data is UiLayoutView =>
    !!data &&
    typeof data === 'object' &&
    typeof (data as UiLayoutView).version === 'number';

/** `channel` is the screen's own: a battle's or the campaign show's */
export function useUiLayoutSync(campaignId: string, channel: string): void {
    const queryClient = useQueryClient();

    // an older or repeated view must not roll the screen back
    const apply = useCallback(
        (data: unknown) => {
            if (!isView(data)) return;

            queryClient.setQueryData<UiLayoutView>(
                uiLayoutKeys.view(campaignId),
                (cached) =>
                    cached && cached.version >= data.version ? cached : data
            );
        },
        [campaignId, queryClient]
    );

    const resync = () => {
        getUiLayout(campaignId).then(apply, () => {});
    };

    usePusherChannel(channel, {
        [BATTLE_UI_EVENT]: apply,
    });
    usePusherConnection(() => {}, resync);
    useReturnAfterHidden(resync);
}
