'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { EyeOff, Settings, Sparkles } from 'lucide-react';

import { BattlePlayerViewToggle } from '../BattlePlayerViewToggle';

import { useMapTools } from '@/components/battle/map/panels/MapToolsContext';
import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import {
    HUD_BRONZE_TILE,
    HUD_FRAME_PANEL,
    HUD_TOP_TILE,
    HudButton,
    HudIconButton,
} from '@/components/hud';
import { HudChipTabs } from '@/components/hud/page/HudChipTabs';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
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

const SECTION =
    'hud-sc text-sm tracking-[.1em] text-[color-mix(in_srgb,var(--hud-accent-fg)_75%,var(--hud-muted))]';

const LINK =
    'flex min-h-10 w-full items-center rounded-sm px-2 text-base text-hud-text hover:bg-hud-accent/15 hover:text-hud-ink';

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

    const tFog = useTranslations('battle.map.fog');

    const inGrid = !!useHudSlot();

    const fog = useMapTools()?.fogView;

    const fogRows = [
        { label: tFog('remember'), value: fog?.remember },
        { label: tFog('shareAllies'), value: fog?.share },
    ];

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
                        HUD_TOP_TILE,
                        "max-md:relative max-md:before:absolute max-md:before:-inset-1 max-md:before:content-[''] max-md:pointer-coarse:min-h-10 max-md:pointer-coarse:min-w-10"
                    )}
                >
                    <Settings className="size-6 max-md:size-5" aria-hidden />
                </HudIconButton>
            </PopoverTrigger>
            <PopoverContent
                align="end"
                className={cn(
                    HUD_FRAME_PANEL,
                    'flex w-[280px] flex-col gap-3 p-[14px]',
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
                {inGrid &&
                    fogRows.map(
                        ({ label, value }) =>
                            value && (
                                <Label
                                    key={label}
                                    variant="plain"
                                    className="flex min-h-10 items-center gap-2 px-2 text-hud-text"
                                >
                                    <Checkbox
                                        checked={value.on}
                                        onCheckedChange={(on) =>
                                            value.set(on === true)
                                        }
                                    />
                                    {label}
                                </Label>
                            )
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
                            HUD_BRONZE_TILE,
                            enabled ? 'text-hud-accent-fg' : 'text-hud-muted'
                        )}
                    >
                        <Sparkles className="size-5" />
                    </HudIconButton>
                </section>
                <BattlePlayerViewToggle
                    showLabel
                    className={cn(
                        HUD_BRONZE_TILE,
                        'h-10 w-full justify-start gap-2 px-3 text-sm whitespace-nowrap'
                    )}
                />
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
                <nav className="flex flex-col border-t border-hud-rule pt-2">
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
