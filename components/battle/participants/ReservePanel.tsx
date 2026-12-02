'use client';

import { useTranslations } from 'next-intl';

import { ReserveParticipantRow } from './ReserveParticipantRow';

import { SideDot } from '@/components/battle/hud';
import { ParticipantSide } from '@/lib/constants/battle';
import { useBattleSceneData } from '@/lib/hooks/battle';

const SIDES = [
    { side: ParticipantSide.ALLY, label: 'allies' },
    { side: ParticipantSide.ENEMY, label: 'enemies' },
] as const;

function ReserveList() {
    const t = useTranslations('battle.sides');

    const {
        roster: { reserve },
    } = useBattleSceneData();

    return SIDES.map(({ side, label }) => {
        const list = reserve.filter((p) => p.basicInfo.side === side);

        if (list.length === 0) return null;

        return (
            <div key={side}>
                <div className="hud-sc flex items-center gap-2 pt-2 text-sm tracking-[.1em] text-[var(--hud-muted)]">
                    <SideDot side={side} />
                    {t(label)}
                </div>
                {list.map((p) => (
                    <ReserveParticipantRow
                        key={p.basicInfo.id}
                        participant={p}
                    />
                ))}
            </div>
        );
    });
}

export function ReserveGroup() {
    const t = useTranslations('battle.reserve');

    const {
        roster: { reserve },
    } = useBattleSceneData();

    if (reserve.length === 0) return null;

    return (
        <section aria-label={t('aria')}>
            <h3 className="hud-sc flex h-8 items-center border-b border-white/[.14] text-base font-bold tracking-[.1em] text-hud-soft">
                {t('title', { count: reserve.length })}
            </h3>
            <ReserveList />
        </section>
    );
}
