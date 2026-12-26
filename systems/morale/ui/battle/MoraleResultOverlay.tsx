'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { useBattleSceneChrome } from '@/lib/hooks/systems-kit';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format/format';
import { TURN_SKIP_MS } from '@/lib/utils/systems-kit/battle-view';
import { moraleResultOf } from '@/systems/morale/rules/check/result-fx';

const die =
    'hud-sc flex items-center justify-center font-extrabold [clip-path:polygon(50%_0,100%_38%,82%_100%,18%_100%,0_38%)] animate-[hud-dropin_.7s_cubic-bezier(.16,1,.3,1)_both]';

const cta =
    'hud-sc mt-8 flex h-12 w-full max-w-xs items-center justify-center text-lg font-bold tracking-[.06em]';

/** Morale goes full screen because it decides the turn; attack and spell results stay in the corner card (ActionResultCard). */
export function MoraleResultOverlay() {
    const t = useTranslations('battleMorale');

    const {
        result: { fx, show },
    } = useBattleSceneChrome();

    const data = moraleResultOf(fx);

    const skipped = data?.outcome === 'skip';

    useEffect(() => {
        if (!skipped) return;

        const id = setTimeout(() => show(null), TURN_SKIP_MS);

        return () => clearTimeout(id);
    }, [skipped, show]);

    if (!data) return null;

    const close = () => show(null);

    const shell =
        'fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden px-8 text-center';

    if (data.outcome === 'extra') {
        return (
            <div
                className={cn(
                    shell,
                    'bg-[radial-gradient(circle_at_50%_42%,rgba(232,199,122,.35)_0,rgba(10,8,6,.92)_55%)]'
                )}
            >
                <div className="absolute top-[42%] left-1/2 size-[1100px] -translate-x-1/2 -translate-y-1/2 animate-[hud-spin_8s_linear_infinite] rounded-full bg-[repeating-conic-gradient(rgba(232,199,122,.16)_0_6deg,transparent_6deg_20deg)] [mask:radial-gradient(circle,#000_20%,transparent_65%)]" />
                <div
                    className={cn(
                        die,
                        'relative mb-5 size-[88px] bg-[#e8c77a] text-3xl text-[var(--palette-primary-foreground,#2a1d05)]'
                    )}
                >
                    {data.d10}
                </div>
                <div className="hud-sc relative animate-[hud-rise_.7s_.25s_both] text-3xl leading-[44px] font-extrabold tracking-[.08em] text-[#f3dc9a] [text-shadow:0_0_24px_rgba(232,199,122,.6)]">
                    {t('extraTitle')}
                </div>
                <div className="relative mt-3 animate-[hud-fade_.5s_.6s_both] text-base">
                    {t('extraText', { name: data.name })}
                </div>
                <div className="relative mt-1.5 text-sm text-hud-soft">
                    {t('detail', {
                        d10: data.d10,
                        morale: signed(data.morale),
                    })}
                </div>
                <HudButton
                    type="button"
                    onClick={close}
                    className={cn(
                        cta,
                        'relative border border-hud-accent bg-hud-accent text-hud-accent-ink'
                    )}
                >
                    {t('toBattle')}
                </HudButton>
            </div>
        );
    }

    return (
        <div
            className={cn(shell, 'bg-[rgba(6,6,8,.9)] backdrop-grayscale')}
            onClick={close}
        >
            <svg
                className="pointer-events-none absolute inset-0 size-full"
                viewBox="0 0 390 812"
                preserveAspectRatio="none"
                aria-hidden
            >
                <path
                    d="M210 0 L190 120 L225 190 L180 300 L205 360 L170 470"
                    fill="none"
                    stroke="rgba(200,200,210,.35)"
                    strokeWidth="2"
                    className="animate-[hud-crack_.35s_.45s_forwards] [stroke-dasharray:400] [stroke-dashoffset:400]"
                />
            </svg>
            <div
                className={cn(
                    die,
                    'mb-5 size-[88px] bg-[#3a3a40] text-3xl text-[#c9c9cf]'
                )}
            >
                {data.d10}
            </div>
            <div className="hud-sc animate-[hud-shake-title_.5s_.45s_both] text-3xl font-extrabold tracking-[.14em] text-[#b9b9c0]">
                {t('skipTitle')}
            </div>
            <div className="mt-3 text-base">
                {t('skipText', { name: data.name })}
            </div>
            <div className="mt-1.5 text-sm text-hud-soft">
                {t('detail', { d10: data.d10, morale: data.morale })}
            </div>
            <div className="mt-8 h-[3px] w-full max-w-xs bg-[#333]">
                <i
                    className="block h-full bg-[var(--enemy)]"
                    style={{
                        animation: `hud-countdown ${TURN_SKIP_MS}ms 0s linear forwards`,
                    }}
                />
            </div>
        </div>
    );
}
