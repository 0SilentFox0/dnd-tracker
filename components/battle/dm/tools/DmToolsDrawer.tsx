'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { AtmosphereBlock } from './AtmosphereBlock';
import { BattleBlock } from './BattleBlock';
import { DM_PANEL_CLASS, DmToolsView } from './DmToolsView';
import { PartyBlock } from './PartyBlock';
import { MusicBlock, SoundboardBlock } from './SoundBlock';

import { BattleDrawer } from '@/components/battle/scene/drawers/BattleDrawer';
import { useHudSlotTargets } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { InHudHost } from '@/components/battle/scene/layout/grid/InHudHost';
import { HudBlock } from '@/components/battle/scene/layout/HudBlock';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import {
    type BattlePageDialogs,
    type DmTab,
    useBattleSceneData,
    type useDmParticipantActions,
    useDmToolsLayout,
    useDmToolsMode,
    useDmToolsUsage,
    useHudBlock,
    usePhoneDmDrawer,
} from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

export interface DmToolsDrawerProps {
    dm: ReturnType<typeof useDmParticipantActions>;
    dialogs: Pick<BattlePageDialogs, 'addParticipant'>;
    onOpen: { castSpell(): void; plan(): void };
    onComplete?: () => void;
    phone?: boolean;
    // a side sheet (reserve) is open over the same corner
    covered?: boolean;
    previewHost?: (el: HTMLDivElement | null) => void;
}

function DmToolsTabs({
    dm,
    dialogs,
    onOpen,
    onComplete,
    previewHost,
}: DmToolsDrawerProps) {
    const { mode, setMode } = useDmToolsMode();

    const inUse = useDmToolsUsage(useSystemBattleUi().participantTools);

    const { activeTab, setActiveTab } = useDmToolsLayout();

    const common = { mode, inUse };

    const body: Record<DmTab, ReactNode> = {
        battle: (
            <BattleBlock
                {...common}
                initiative={dm.initiative}
                onComplete={onComplete}
                onOpenPlan={onOpen.plan}
            />
        ),
        party: (
            <PartyBlock
                {...common}
                dm={dm}
                dialogs={dialogs}
                onOpenCastSpell={onOpen.castSpell}
            />
        ),
        atmosphere: <AtmosphereBlock {...common} previewHost={previewHost} />,
        music: <MusicBlock />,
        soundboard: <SoundboardBlock />,
    };

    return (
        <DmToolsView
            tab={{ value: activeTab, set: setActiveTab }}
            mode={{ value: mode, set: setMode }}
            body={body}
        />
    );
}

export function DmToolsDrawer(props: DmToolsDrawerProps) {
    const t = useTranslations('battleDm.drawer');

    const { viewer } = useBattleSceneData();

    const phoneDrawer = usePhoneDmDrawer();

    const hud = useHudBlock('dm');

    const inGrid = !!useHudSlotTargets();

    const { phone, covered } = props;

    if (!viewer.isDM || viewer.readOnly) return null;

    if (phone)
        return (
            <BattleDrawer
                drawer="dm"
                open={phoneDrawer.open && !covered}
                onOpenChange={phoneDrawer.setOpen}
                title={t('title')}
            >
                <DmToolsTabs {...props} />
            </BattleDrawer>
        );

    const open = !covered;

    return (
        <InHudHost id="dm">
            <HudBlock
                block="dm"
                edge="top"
                detachedButton="-top-2 -left-3"
                className={cn(
                    inGrid
                        ? 'relative max-h-full min-h-0 w-full'
                        : 'absolute top-14 right-3 z-40 max-h-[max(16rem,calc(100%-5.25rem-var(--hud-dock-h,0px)))] w-[392px] max-w-[calc(100%-1.5rem)]',
                    hud.collapsed && 'hidden',
                    'motion-safe:transition-[opacity,transform,visibility] motion-safe:duration-200',
                    !open && 'invisible translate-x-4 opacity-0'
                )}
            >
                <section
                    data-slot="dm-tools-drawer"
                    aria-label={t('title')}
                    inert={!open}
                    onKeyDown={(e) => {
                        if (e.key !== 'Escape' || e.defaultPrevented) return;

                        if (!hud.collapsed) hud.toggle();
                    }}
                    className={DM_PANEL_CLASS}
                >
                    <DmToolsTabs {...props} />
                </section>
            </HudBlock>
        </InHudHost>
    );
}
