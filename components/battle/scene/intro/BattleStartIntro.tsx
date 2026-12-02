'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Swords } from 'lucide-react';

import './intro.css';
import { holdFxQueue, useBattleSceneData } from '@/lib/hooks/battle';

export const INTRO_TOTAL_MS = 4500;

const STAGES: ReadonlyArray<[number, string]> = [
    [2000, 'tokens'],
    [3000, 'tokens init'],
];

export interface BattleStartIntroProps {
    finish(): void;
    summary: { title: string; allies: number; enemies: number };
}

export function BattleStartIntro({ finish, summary }: BattleStartIntroProps) {
    const t = useTranslations('battle.intro');

    const {
        battle,
        turn: { current },
    } = useBattleSceneData();

    const root = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        holdFxQueue(true);

        return () => holdFxQueue(false);
    }, []);

    useEffect(() => {
        const scene = root.current?.parentElement;

        const timers = [
            ...STAGES.map(([ms, value]) =>
                setTimeout(() => scene?.setAttribute('data-intro', value), ms)
            ),
            setTimeout(finish, INTRO_TOTAL_MS),
        ];

        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') finish();
        };

        window.addEventListener('keydown', onKey);

        return () => {
            timers.forEach(clearTimeout);
            window.removeEventListener('keydown', onKey);
            scene?.removeAttribute('data-intro');
        };
    }, [finish]);

    return (
        <div
            ref={root}
            role="presentation"
            data-testid="battle-start-intro"
            aria-label={t('skip')}
            onClick={finish}
            className="fixed inset-0 z-[70] grid cursor-pointer place-items-center"
        >
            <div className="intro-backdrop absolute inset-0" />
            <div className="intro-flash pointer-events-none absolute inset-0" />
            <div className="intro-center flex flex-col items-center gap-3 px-4 text-center">
                <Swords
                    className="intro-emblem size-20 text-amber-300 drop-shadow-[0_0_18px_rgba(230,194,90,0.7)]"
                    strokeWidth={1.4}
                />
                <h2 className="intro-title hud-sc text-4xl text-white [text-shadow:0_0_30px_rgba(230,120,40,0.6)] md:text-6xl">
                    {t('title')}
                </h2>
                <p className="intro-sub text-base text-white/70 md:text-lg">
                    {summary.title} ·{' '}
                    {t('sides', {
                        allies: summary.allies,
                        enemies: summary.enemies,
                    })}
                </p>
            </div>
            {current && (
                <div className="intro-banner hud-sc pointer-events-none absolute inset-x-0 bottom-24 text-center text-2xl text-white [text-shadow:0_2px_12px_#000]">
                    {t('banner', {
                        round: battle.currentRound,
                        name: current.basicInfo.name,
                    })}
                </div>
            )}
        </div>
    );
}
