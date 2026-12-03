'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { useNow } from '@/lib/hooks/common';
import { clamp } from '@/lib/utils/common/clamp';

interface TurnCountdownProps {
    seconds: number;
    onElapsed: () => void;
    onStay: () => void;
    onDisable: () => void;
}

export function TurnCountdown(props: TurnCountdownProps) {
    return <TurnCountdownRun key={props.seconds} {...props} />;
}

function TurnCountdownRun({
    seconds,
    onElapsed,
    onStay,
    onDisable,
}: TurnCountdownProps) {
    const t = useTranslations('battle.countdown');

    const [started] = useState(() => Date.now());

    const elapse = useEffectEvent(onElapsed);

    const [expired, setExpired] = useState(false);

    const now = useNow(250, !expired);

    const left = clamp(
        seconds - Math.floor((now - started) / 1_000),
        0,
        seconds
    );

    const done = left <= 0;

    if (done && !expired) setExpired(true);

    useEffect(() => {
        if (!done) return;

        elapse();
    }, [done]);

    return (
        <div className="relative mt-2 flex min-h-[52px] flex-wrap items-center gap-x-3 gap-y-1 overflow-hidden border border-[var(--enemy)] bg-[var(--enemy)]/20 px-3.5 py-1.5">
            <span className="flex-1 text-base text-[var(--ink)]">
                {t.rich('endsIn', { left, b: (chunks) => <b>{chunks}</b> })}
                <span role="alert" className="block text-xs opacity-80">
                    {t('reason')}
                </span>
            </span>
            <HudButton
                type="button"
                onClick={onStay}
                className="hud-sc h-10 border border-white/40 px-3.5 text-base font-bold text-[var(--ink)]"
            >
                {t('stay')}
            </HudButton>
            <HudButton
                type="button"
                onClick={onDisable}
                className="hud-sc h-8 border border-white/20 px-3 text-sm text-[var(--ink)]"
            >
                {t('disable')}
            </HudButton>
            <i
                className="absolute bottom-0 left-0 h-[3px] bg-[#c0392b]"
                style={{
                    animation: `hud-countdown ${seconds}s linear forwards`,
                }}
            />
        </div>
    );
}
