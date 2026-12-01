'use client';

import { useTranslations } from 'next-intl';

import { WaitingNotice } from '@/components/hud';
import { useCounterWindow, useReactionWindow } from '@/lib/hooks/battle';

export function CounterWindowBanner() {
    const t = useTranslations('battle.counterWindow');

    const counter = useCounterWindow();

    const reaction = useReactionWindow();

    if (counter.window && counter.offers.length === 0)
        return (
            <WaitingNotice>
                {t(counter.window.dmDeciding ? 'bannerDm' : 'banner', {
                    seconds: counter.secondsLeft,
                })}
            </WaitingNotice>
        );

    if (reaction.window && reaction.offers.length === 0)
        return (
            <WaitingNotice>
                {t(
                    reaction.window.dmDeciding
                        ? 'bannerReactionDm'
                        : 'bannerReaction',
                    { seconds: reaction.secondsLeft }
                )}
            </WaitingNotice>
        );

    return null;
}
