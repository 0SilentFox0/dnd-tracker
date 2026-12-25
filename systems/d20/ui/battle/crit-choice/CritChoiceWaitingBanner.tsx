'use client';

import { useTranslations } from 'next-intl';

import { WaitingNotice } from '@/components/hud';
import { useBattleSceneData } from '@/lib/hooks/systems-kit';
import { asShownCrit } from '@/lib/utils/battle/kit';

export function CritChoiceWaitingBanner() {
    const t = useTranslations('battle.critChoice');

    const tRider = useTranslations('battleD20.riderChoice');

    const { battle, viewer } = useBattleSceneData();

    const pending = asShownCrit(battle.pendingChoice);

    // reaction and counter windows and choices of another system have their own notices
    if (
        viewer.isDM ||
        !pending ||
        (!pending.triggers.length && !pending.riders?.length)
    )
        return null;

    const ridersWait = pending.triggers.length === 0;

    const holdsAll =
        ridersWait &&
        pending.riders?.every(
            (r) =>
                !!viewer.userId &&
                battle.initiativeOrder.find(
                    (p) => p.basicInfo.id === r.holderId
                )?.basicInfo.controlledBy === viewer.userId
        );

    if (holdsAll) return null;

    return (
        <WaitingNotice>
            {ridersWait ? tRider('waitingBanner') : t('waitingBanner')}
        </WaitingNotice>
    );
}
