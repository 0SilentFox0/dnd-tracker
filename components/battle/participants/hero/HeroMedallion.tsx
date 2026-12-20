'use client';

import { useMemo } from 'react';

import { HpFigure, ZoomablePortrait } from '@/components/battle/hud';
import { useBattleRules, useBattleSceneData } from '@/lib/hooks/battle';
import { useTokenCameraFeeds } from '@/lib/hooks/call';
import { hpRatio } from '@/lib/utils/battle/view';
import type { BattleParticipant } from '@/types/battle';

const PORTRAIT = 128;

export function HeroMedallion({
    hero,
    small,
}: {
    hero: BattleParticipant;
    small: boolean;
}) {
    const { select } = useBattleSceneData();

    const { hpLabel, levels } = useBattleRules();

    const candidates = useMemo(
        () => [{ participant: hero, portraitPx: PORTRAIT }],
        [hero]
    );

    const camera = useTokenCameraFeeds(candidates).get(hero.basicInfo.id);

    return (
        <div
            data-slot="hero-medallion"
            data-size={small ? 'small' : undefined}
            className="hud-medal"
        >
            <div className="hud-medal-back" />
            <u className="hud-medal-gem" />
            <div className="hud-medal-ring">
                <ZoomablePortrait
                    participant={hero}
                    onOpenDetails={() => select(hero.basicInfo.id)}
                    fx="main"
                    camera={camera}
                    size={PORTRAIT}
                    className="!shadow-none"
                />
            </div>
            {levels && (
                <span className="hud-medal-lvl hud-sc">
                    {hero.abilities.level}
                </span>
            )}
            <div data-slot="hero-hp" className="hud-medal-hp">
                <span className="hud-medal-hp-num">
                    <HpFigure participant={hero} prefix={hpLabel.prefix} />
                </span>
                <div className="hud-medal-hp-bar">
                    <i style={{ width: `${hpRatio(hero) * 100}%` }} />
                </div>
            </div>
        </div>
    );
}
