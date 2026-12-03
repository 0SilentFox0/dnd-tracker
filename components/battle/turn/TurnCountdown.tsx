'use client';

import { useEffect, useEffectEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { useNow } from '@/lib/hooks/common';
import { clamp } from '@/lib/utils/common/clamp';

export function TurnCountdown({
    seconds,
    onElapsed,
    onStay,
    onDisable,
}: {
    seconds: number;
    onElapsed: () => void;
    onStay: () => void;
    onDisable: () => void;
}) {
    const t = useTranslations('battle.countdown');

    const [run, setRun] = useState({ seconds, started: 0, stopped: false });

    const elapse = useEffectEvent(onElapsed);

    const now = useNow(250, !run.stopped);

    let cur = run;

    if (run.seconds !== seconds || run.started === 0) {
        cur = { seconds, started: now, stopped: false };
        setRun(cur);
    }

    const left = clamp(
        seconds - Math.floor((now - cur.started) / 1_000),
        0,
        seconds
    );

    if (left <= 0 && !cur.stopped) setRun({ ...cur, stopped: true });

    useEffect(() => {
        if (run.stopped) elapse();
    }, [run.stopped, run.started]);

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
