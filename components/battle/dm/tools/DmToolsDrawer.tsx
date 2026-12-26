'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import {
    AudioLines,
    CloudSunRain,
    Music,
    Swords,
    Users,
} from 'lucide-react';

import { AtmosphereBlock } from './AtmosphereBlock';
import { BattleBlock } from './BattleBlock';
import { PartyBlock } from './PartyBlock';
import { MusicBlock, SoundboardBlock } from './SoundBlock';

import { BattleDrawer } from '@/components/battle/scene/drawers/BattleDrawer';
import { useHudSlotTargets } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { InHudHost } from '@/components/battle/scene/layout/grid/InHudHost';
import { HudBlock } from '@/components/battle/scene/layout/HudBlock';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
import { HUD_FRAME_PANEL } from '@/components/hud';
import { HudTabs } from '@/components/hud/form/HudTabs';
import { HudSegmented } from '@/components/hud/HudSegmented';
import {
    type BattlePageDialogs,
    DM_TABS,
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
import type { DmToolsMode } from '@/lib/utils/battle/dm-tools';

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

const TAB_ICONS = {
    battle: <Swords />,
    party: <Users />,
    atmosphere: <CloudSunRain />,
    music: <Music />,
    soundboard: <AudioLines />,
} satisfies Record<DmTab, ReactNode>;

const TAB_TOURS: Partial<Record<DmTab, string>> = {
    battle: 'battle.dm-actions',
    party: 'battle.dm-party',
    music: 'battle.dm-music',
    soundboard: 'battle.dm-soundboard',
};

function DmToolsTabs({
    dm,
    dialogs,
    onOpen,
    onComplete,
    previewHost,
}: DmToolsDrawerProps) {
    const t = useTranslations('battleDm');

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

    const tabs = DM_TABS.map((id) => ({
        id,
        label: t(`blocks.${id}`),
        icon: TAB_ICONS[id],
        tour: TAB_TOURS[id],
        content: (
            <section data-block={id} className="min-h-0">
                <h3 className="hud-sc flex items-center gap-2.5 px-3.5 pt-3 pb-2 text-xl font-semibold text-hud-ink after:ml-1.5 after:h-px after:flex-1 after:bg-gradient-to-r after:from-hud-rule after:to-transparent before:size-[7px] before:rotate-45 before:bg-hud-accent-fg">
                    {t(`heads.${id}`)}
                </h3>
                <div className="flex flex-wrap gap-1 px-1 pb-2">{body[id]}</div>
            </section>
        ),
    }));

    return (
        <>
            <HudTabs
                tabs={tabs}
                value={activeTab}
                onValueChange={setActiveTab}
                keepMounted
                styles={{
                    variant: 'panel',
                    content: 'min-h-0 max-h-[26rem] overflow-y-auto',
                }}
            />
                <div className="mt-1 flex items-center justify-end gap-2 border-t border-hud-rule pt-2 text-xs text-hud-muted">
                    <span>{t('drawer.actionSet')}</span>
                    <HudSegmented<DmToolsMode>
                        id="dm-tools-mode"
                        label={t('drawer.actionSet')}
                        value={mode}
                        onValueChange={setMode}
                        options={[
                            { value: 'simple', label: t('drawer.simple') },
                            { value: 'advanced', label: t('drawer.advanced') },
                        ]}
                    />
                </div>
        </>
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
                    className={cn(
                        HUD_FRAME_PANEL,
                        'pointer-events-auto flex min-h-0 flex-col overflow-y-auto p-[11px] pb-4'
                    )}
                >
                    <DmToolsTabs {...props} />
                </section>
            </HudBlock>
        </InHudHost>
    );
}
