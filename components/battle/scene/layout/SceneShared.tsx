'use client';

import type { ReactNode, Ref } from 'react';
import { useTranslations } from 'next-intl';

import { AwaitingDmBanner } from '../banners/AwaitingDmBanner';
import { BattleOverBanner } from '../banners/BattleOverBanner';
import { BattleDrawer } from '../drawers/BattleDrawer';
import { BattleLogButton } from '../top/BattleLogButton';
import { BattleSettingsButton } from '../top/BattleSettingsButton';
import { DmReopenButton } from '../top/DmReopenButton';
import { InNoticeStack, MapStripSlotContext } from './MapStrip';
import { type SceneSlots, SceneSlotsContext } from './SceneSlots';

import { BattleLog } from '@/components/battle/log/BattleLog';
import { MapToolsProvider } from '@/components/battle/map/panels/MapToolsContext';
import { ReserveGroup } from '@/components/battle/participants/ReservePanel';
import { BattleStatus } from '@/lib/constants/battle';
import {
    useBattleSceneChrome,
    useBattleSceneData,
    useDmLogTab,
    useSceneDrawers,
} from '@/lib/hooks/battle';

export function SceneProviders({
    slots,
    resultSlot,
    children,
}: {
    slots: SceneSlots;
    resultSlot: HTMLDivElement | null;
    children: ReactNode;
}) {
    return (
        <MapToolsProvider>
            <SceneSlotsContext value={slots}>
                <MapStripSlotContext value={resultSlot}>
                    {children}
                </MapStripSlotContext>
            </SceneSlotsContext>
        </MapToolsProvider>
    );
}

export function SceneNotices() {
    const { battle, awaiting } = useBattleSceneData();

    return (
        <InNoticeStack>
            {battle.status === BattleStatus.COMPLETED && <BattleOverBanner />}
            {awaiting && <AwaitingDmBanner />}
        </InNoticeStack>
    );
}

type Drawers = ReturnType<typeof useSceneDrawers>;

export function SceneTopButtons({
    ref,
    className,
    phone,
    settings,
    drawers,
    covered = false,
}: {
    ref: Ref<HTMLDivElement>;
    className: string;
    phone?: boolean;
    settings: Pick<Parameters<typeof BattleSettingsButton>[0], 'view' | 'tabs'>;
    drawers: Pick<Drawers, 'toggle' | 'active'>;
    covered?: boolean;
}) {
    const { log } = useBattleSceneChrome();

    const {
        battle,
        viewer: { isDM, readOnly },
    } = useBattleSceneData();

    const dmLog = useDmLogTab();

    const inPanel =
        !phone && isDM && !readOnly && battle.status !== BattleStatus.PREPARED;

    return (
        <div ref={ref} className={className}>
            <DmReopenButton
                phone={phone}
                covered={covered}
                onReveal={() => drawers.active && drawers.toggle(drawers.active)}
            />
            <BattleSettingsButton
                {...settings}
                onOpenReserve={() => drawers.toggle('reserve')}
            />
            <BattleLogButton
                open={inPanel ? dmLog.open : log.open}
                onToggle={() => {
                    if (!inPanel) return drawers.toggle('log');

                    if (drawers.active) drawers.toggle(drawers.active);

                    dmLog.toggleLog();
                }}
            />
        </div>
    );
}

export function SceneDrawers({
    drawers,
}: {
    drawers: Pick<Drawers, 'drawer' | 'onOpenChange'>;
}) {
    const t = useTranslations('battle.drawers');

    const {
        battle,
        roster: { reserve },
    } = useBattleSceneData();

    const { log } = useBattleSceneChrome();

    return (
        <>
            <BattleDrawer
                drawer="log"
                open={log.open}
                onOpenChange={(o) => !o && log.close()}
                title={t('log')}
            >
                <BattleLog key={log.focus ?? 'latest'} />
            </BattleDrawer>
            {battle.map && (
                <BattleDrawer
                    drawer="reserve"
                    open={drawers.drawer === 'reserve' && reserve.length > 0}
                    onOpenChange={drawers.onOpenChange('reserve')}
                    title={t('reserve')}
                >
                    <ReserveGroup />
                </BattleDrawer>
            )}
        </>
    );
}
