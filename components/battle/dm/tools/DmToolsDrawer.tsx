'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronRight, CloudSun, Music, Swords, Users } from 'lucide-react';

import { AtmosphereBlock } from './AtmosphereBlock';
import { BattleBlock } from './BattleBlock';
import { DmBlock } from './DmBlock';
import { PartyBlock } from './PartyBlock';
import { SoundBlock } from './SoundBlock';

import { BattleDrawer } from '@/components/battle/scene/drawers/BattleDrawer';
import { HUD_GLASS, HudIconButton } from '@/components/hud';
import { HudSegmented } from '@/components/hud/HudSegmented';
import {
    type BattlePageDialogs,
    useBattleScene,
    type useDmParticipantActions,
    useDmToolsLayout,
    useDmToolsMode,
    useDmToolsUsage,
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
    // a side sheet (log, reserve) is open over the same corner
    covered?: boolean;
    previewHost?: (el: HTMLDivElement | null) => void;
}

function DmToolsBlocks({
    dm,
    dialogs,
    onOpen,
    onComplete,
    phone,
    previewHost,
}: DmToolsDrawerProps) {
    const { mode } = useDmToolsMode();

    const inUse = useDmToolsUsage();

    const layout = useDmToolsLayout();

    const common = { mode, inUse };

    return (
        <div className="flex flex-col gap-1">
            <DmBlock
                id="battle"
                data-tour="battle.dm-actions"
                icon={Swords}
                open={layout.blocks.battle}
                onToggle={() => layout.toggleBlock('battle')}
            >
                <BattleBlock
                    {...common}
                    initiative={dm.initiative}
                    onComplete={onComplete}
                    onOpenPlan={onOpen.plan}
                />
            </DmBlock>
            <DmBlock
                id="party"
                icon={Users}
                open={layout.blocks.party}
                onToggle={() => layout.toggleBlock('party')}
            >
                <PartyBlock
                    {...common}
                    dm={dm}
                    dialogs={dialogs}
                    onOpenCastSpell={onOpen.castSpell}
                />
            </DmBlock>
            <DmBlock
                id="atmosphere"
                icon={CloudSun}
                open={layout.blocks.atmosphere}
                onToggle={() => layout.toggleBlock('atmosphere')}
            >
                <AtmosphereBlock {...common} previewHost={previewHost} />
            </DmBlock>
            <DmBlock
                id="sound"
                data-tour="battle.dm-sound"
                icon={Music}
                open={layout.blocks.sound}
                onToggle={() => layout.toggleBlock('sound')}
            >
                <SoundBlock phone={!!phone} />
            </DmBlock>
        </div>
    );
}

export function DmToolsDrawer(props: DmToolsDrawerProps) {
    const t = useTranslations('battleDm.drawer');

    const { viewer } = useBattleScene();

    const layout = useDmToolsLayout();

    const { mode, setMode } = useDmToolsMode();

    const phoneDrawer = usePhoneDmDrawer();

    const { phone, covered } = props;

    const open = (phone ? phoneDrawer.open : layout.drawerOpen) && !covered;

    const setOpen = phone ? phoneDrawer.setOpen : layout.setDrawerOpen;

    useEffect(() => {
        if (!open) return;

        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || e.defaultPrevented) return;

            e.preventDefault();

            setOpen(false);
        };

        document.addEventListener('keydown', onKey);

        return () => document.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    if (!viewer.isDM || viewer.readOnly) return null;

    if (phone)
        return (
            <BattleDrawer
                drawer="dm"
                open={open}
                onOpenChange={setOpen}
                title={t('title')}
            >
                <DmToolsBlocks {...props} />
            </BattleDrawer>
        );

    return (
        <section
            data-slot="dm-tools-drawer"
            aria-label={t('title')}
            inert={!open}
            className={cn(
                HUD_GLASS,
                'absolute top-14 right-3 z-40 flex max-h-[calc(100%-4.5rem)] w-[340px] max-w-[calc(100%-1.5rem)] flex-col',
                'motion-safe:transition-[opacity,transform,visibility] motion-safe:duration-200',
                open
                    ? 'translate-x-0 opacity-100'
                    : 'invisible translate-x-4 opacity-0'
            )}
        >
            <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-white/15 pr-2 pl-4">
                <h2 className="hud-sc text-base font-bold tracking-[.1em] text-hud-ink">
                    {t('title')}
                </h2>
                <HudSegmented<DmToolsMode>
                    id="dm-tools-mode"
                    label={t('title')}
                    value={mode}
                    onValueChange={setMode}
                    options={[
                        { value: 'simple', label: t('simple') },
                        { value: 'advanced', label: t('advanced') },
                    ]}
                />
                <HudIconButton
                    type="button"
                    data-tour="battle.dm-close"
                    aria-label={t('hide')}
                    title={t('hide')}
                    onClick={() => setOpen(false)}
                    className="text-[var(--ink)] hover:bg-white/10"
                >
                    <ChevronRight className="size-4" />
                </HudIconButton>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
                <DmToolsBlocks {...props} />
            </div>
        </section>
    );
}
