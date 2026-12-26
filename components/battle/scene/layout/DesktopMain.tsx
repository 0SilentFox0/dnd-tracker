'use client';

import { useTranslations } from 'next-intl';

import { MapBoundary } from '../BattleBoundaries';

import { SideDot } from '@/components/battle/hud';
import { BattleMapPanel } from '@/components/battle/map/panels/BattleMapPanel';
import { MapPreviewSlotContext } from '@/components/battle/map/panels/MapToolsSlot';
import { ParticipantList } from '@/components/battle/participants/ParticipantList';
import { ParticipantSide } from '@/lib/constants/battle';
import { useBattleSceneData } from '@/lib/hooks/battle';

const H3 = ({
    side,
    children,
}: {
    side: ParticipantSide;
    children: React.ReactNode;
}) => (
    <h3 className="hud-sc flex h-8 items-center gap-2 border-b border-white/[.14] text-base font-bold tracking-[.1em] text-hud-soft">
        <SideDot side={side} />
        {children}
    </h3>
);

function BattleColumns() {
    const t = useTranslations('battle.sides');

    const {
        roster: { allies, enemies },
    } = useBattleSceneData();

    return (
        <>
            <div className="min-w-0">
                <H3 side={ParticipantSide.ALLY}>
                    {t('alliesCount', { count: allies.length })}
                </H3>
                <ParticipantList side={ParticipantSide.ALLY} className="px-0" />
            </div>
            <div className="min-w-0">
                <H3 side={ParticipantSide.ENEMY}>
                    {t('enemiesCount', { count: enemies.length })}
                </H3>
                <ParticipantList
                    side={ParticipantSide.ENEMY}
                    className="px-0"
                />
            </div>
        </>
    );
}

/** The map, or both sides in columns */
export function DesktopMain({
    onMap,
    preview,
    onShowList,
    onBusyChange,
}: {
    onMap: boolean;
    /** where the fog preview of the map tools is drawn */
    preview: { slot: HTMLDivElement | null };
    onShowList: () => void;
    onBusyChange: (busy: boolean) => void;
}) {
    if (!onMap)
        return (
            <main
                data-participant-scroll
                className="absolute inset-0 grid grid-cols-2 content-start gap-6 overflow-y-auto pt-28 pr-6 pb-40 pl-6 [&:has(~[data-call-corner])]:pl-20"
            >
                <BattleColumns />
            </main>
        );

    return (
        <main className="absolute inset-0">
            <MapPreviewSlotContext.Provider value={preview.slot}>
                <MapBoundary onShowList={onShowList}>
                    <BattleMapPanel onBusyChange={onBusyChange} />
                </MapBoundary>
            </MapPreviewSlotContext.Provider>
        </main>
    );
}
