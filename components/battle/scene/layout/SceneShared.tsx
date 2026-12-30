'use client';

import { Fragment, type ReactNode, type Ref } from 'react';
import { useTranslations } from 'next-intl';

import { AwaitingDmBanner } from '../banners/AwaitingDmBanner';
import { BattleOverBanner } from '../banners/BattleOverBanner';
import { DialogBoundary } from '../BattleBoundaries';
import { BattleDrawer } from '../drawers/BattleDrawer';
import { BattleDmViewTile } from '../top/BattleDmViewTile';
import { BattleLogButton, useLogHotkey } from '../top/BattleLogButton';
import { BattleSettingsButton } from '../top/BattleSettingsButton';
import { DmReopenButton } from '../top/DmReopenButton';
import { InNoticeStack, MapStripSlotContext } from './MapStrip';
import { type SceneSlots, SceneSlotsContext } from './SceneSlots';

import { BattleLog } from '@/components/battle/log/BattleLog';
import { MapToolsProvider } from '@/components/battle/map/panels/MapToolsContext';
import { ReserveGroup } from '@/components/battle/participants/ReservePanel';
import { CallToolTile } from '@/components/call/CallToolTile';
import { HelpSearchButton } from '@/components/help/search/HelpSearchButton';
import { BattleStatus } from '@/lib/constants/battle';
import type { HudPartId } from '@/lib/constants/battle/hud';
import {
    useBattleSceneChrome,
    useBattleSceneData,
    useHudBlock,
    useSceneDrawers,
} from '@/lib/hooks/battle';
import {
    HudPartsContext,
    useHudParts,
    useUiLayout,
} from '@/lib/hooks/battle-interface';

export function SceneProviders({
    slots,
    resultSlot,
    children,
}: {
    slots: SceneSlots;
    resultSlot: HTMLDivElement | null;
    children: ReactNode;
}) {
    const { campaignId } = useBattleSceneData();

    const parts = useUiLayout(campaignId).layout?.battle?.parts;

    return (
        <HudPartsContext value={parts}>
            <MapToolsProvider>
                <SceneSlotsContext value={slots}>
                    <MapStripSlotContext value={resultSlot}>
                        {children}
                    </MapStripSlotContext>
                </SceneSlotsContext>
            </MapToolsProvider>
        </HudPartsContext>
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

    const parts = useHudParts('menu');

    const { collapsed: dmFolded } = useHudBlock('dm');

    const toggleLog = () => drawers.toggle('log');

    useLogHotkey(toggleLog);

    const buttons: Record<HudPartId<'menu'>, ReactNode> = {
        reopen: (
            <DmReopenButton
                phone={phone}
                covered={covered}
                onReveal={() => drawers.active && drawers.toggle(drawers.active)}
            />
        ),
        // the phone row has no room: search sits in the settings menu
        search: !phone && <HelpSearchButton variant="battle" />,
        settings: (
            <BattleSettingsButton
                {...settings}
                onOpenReserve={() => drawers.toggle('reserve')}
            />
        ),
        log: <BattleLogButton open={log.open} onToggle={toggleLog} />,
    };

    // the only way back to the DM drawer of a phone and to a folded DM panel
    const drawn = (id: HudPartId<'menu'>) =>
        parts.shown.includes(id) || (id === 'reopen' && (!!phone || dmFolded));

    return (
        <div
            ref={ref}
            className={className}
            data-tour-hidden={drawn('log') ? undefined : 'battle.log'}
        >
            {parts.all.map((id) => (
                <Fragment key={id}>
                    {id === 'search' && <BattleDmViewTile phone={phone} />}
                    {drawn(id) && buttons[id]}
                    {id === 'settings' && phone && (
                        <CallToolTile variant="battle" />
                    )}
                </Fragment>
            ))}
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
                <DialogBoundary open={log.open} onClose={log.close}>
                    <BattleLog key={log.focus ?? 'latest'} />
                </DialogBoundary>
            </BattleDrawer>
            {battle.map && (
                <BattleDrawer
                    drawer="reserve"
                    open={drawers.drawer === 'reserve' && reserve.length > 0}
                    onOpenChange={drawers.onOpenChange('reserve')}
                    title={t('reserve')}
                >
                    <DialogBoundary
                        open={drawers.drawer}
                        onClose={() => drawers.onOpenChange('reserve')(false)}
                    >
                        <ReserveGroup />
                    </DialogBoundary>
                </BattleDrawer>
            )}
        </>
    );
}
