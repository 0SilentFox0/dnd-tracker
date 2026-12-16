'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { EyeOff, Settings, Sparkles } from 'lucide-react';

import { BattlePlayerViewToggle } from '../BattlePlayerViewToggle';

import { HUD_GLASS, HudButton, HudIconButton } from '@/components/hud';
import { HudChipTabs } from '@/components/hud/page/HudChipTabs';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    type BattleViewMode,
    MAP_TAB,
    type MobileBattleTab,
    toggleHudAll,
    useBattleSceneData,
    useFxEnabled,
} from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

const SECTION = 'hud-sc text-xs tracking-[.1em] text-[var(--hud-muted)]';

const LINK =
    'hud-sc flex min-h-9 items-center rounded-lg px-2 text-sm text-hud-soft hover:bg-white/10 hover:text-hud-ink';

interface BattleSettingsButtonProps {
    view?: { mode: BattleViewMode; set: (mode: BattleViewMode) => void };
    tabs?: { value: MobileBattleTab; set: (tab: MobileBattleTab) => void };
    onOpenReserve?: () => void;
}

export function BattleSettingsButton({
    view,
    tabs,
    onOpenReserve,
}: BattleSettingsButtonProps) {
    const t = useTranslations('battle.topBar');

    const ts = useTranslations('battle.scene');

    const tSides = useTranslations('battle.sides');

    const td = useTranslations('battle.drawers');

    const {
        battle,
        roster: { allies, enemies, reserve },
    } = useBattleSceneData();

    const { enabled, motionAllowed, setEnabled } = useFxEnabled();

    const hasMap = !!battle.map;

    return (
        <Popover>
            <PopoverTrigger asChild>
                <HudIconButton
                    size="md"
                    data-tour="battle.settings"
                    aria-label={td('settings')}
                    title={td('settings')}
                    className={cn(
                        HUD_GLASS,
                        'pointer-events-auto flex items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:outline-none',
                        "max-md:relative max-md:before:absolute max-md:before:-inset-1 max-md:before:content-[''] max-md:pointer-coarse:min-h-10 max-md:pointer-coarse:min-w-10"
                    )}
                >
                    <Settings className="size-6 max-md:size-5" aria-hidden />
                </HudIconButton>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                className={cn(
                    HUD_GLASS,
                    'flex w-[260px] flex-col gap-3 p-3',
                    'motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:zoom-in-95 motion-safe:data-[state=open]:fade-in'
                )}
            >
                {view && hasMap && (
                    <section className="flex flex-col gap-1.5">
                        <h3 className={SECTION}>{td('view')}</h3>
                        <HudChipTabs
                            ariaLabel={ts('viewMode')}
                            items={[
                                {
                                    key: 'map',
                                    label: ts('viewMap'),
                                    active: view.mode === 'map',
                                    onSelect: () => view.set('map'),
                                },
                                {
                                    key: 'columns',
                                    label: ts('viewColumns'),
                                    active: view.mode === 'columns',
                                    onSelect: () => view.set('columns'),
                                },
                            ]}
                        />
                    </section>
                )}
                {tabs && (
                    <section className="flex flex-col gap-1.5">
                        <h3 className={SECTION}>{td('view')}</h3>
                        <HudChipTabs
                            wrap
                            ariaLabel={ts('viewMode')}
                            items={[
                                ...(hasMap
                                    ? [
                                          {
                                              key: MAP_TAB,
                                              label: ts('viewMap'),
                                              active: tabs.value === MAP_TAB,
                                              onSelect: () => tabs.set(MAP_TAB),
                                          },
                                      ]
                                    : []),
                                {
                                    key: ParticipantSide.ALLY,
                                    label: `${tSides('allies')} ${allies.length}`,
                                    active: tabs.value === ParticipantSide.ALLY,
                                    onSelect: () =>
                                        tabs.set(ParticipantSide.ALLY),
                                },
                                {
                                    key: ParticipantSide.ENEMY,
                                    label: `${tSides('enemies')} ${enemies.length}`,
                                    active:
                                        tabs.value === ParticipantSide.ENEMY,
                                    onSelect: () =>
                                        tabs.set(ParticipantSide.ENEMY),
                                },
                            ]}
                        />
                    </section>
                )}
                <section className="flex items-center gap-2">
                    <HudIconButton
                        size="md"
                        disabled={!motionAllowed}
                        title={motionAllowed ? undefined : t('fxDisabledHint')}
                        onClick={() => setEnabled(!enabled)}
                        aria-label={enabled ? t('fxOn') : t('fxOff')}
                        aria-pressed={enabled}
                        className={cn(
                            'hover:bg-white/10',
                            enabled ? 'text-hud-accent-fg' : 'text-hud-muted'
                        )}
                    >
                        <Sparkles className="size-5" />
                    </HudIconButton>
                    <BattlePlayerViewToggle className="size-10" />
                </section>
                {view && (
                    <HudButton
                        onClick={toggleHudAll}
                        className={cn(LINK, 'gap-2')}
                    >
                        <EyeOff className="size-4" aria-hidden />
                        {t('hideHud')}
                    </HudButton>
                )}
                {onOpenReserve && hasMap && reserve.length > 0 && (
                    <HudButton
                        data-tour="battle.reserve"
                        onClick={onOpenReserve}
                        className={cn(LINK, 'justify-between')}
                    >
                        {td('reserve')}
                        <span className="hud-num">{reserve.length}</span>
                    </HudButton>
                )}
                <nav className="flex flex-col">
                    <Link
                        href={`/campaigns/${battle.campaignId}`}
                        className={LINK}
                    >
                        {t('toCampaign')}
                    </Link>
                    <Link
                        href="/help/player-battle"
                        target="_blank"
                        className={LINK}
                    >
                        {t('help')}
                    </Link>
                </nav>
            </PopoverContent>
        </Popover>
    );
}
