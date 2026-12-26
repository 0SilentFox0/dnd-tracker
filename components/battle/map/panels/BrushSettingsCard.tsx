'use client';

import { type ReactNode, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronDown, ChevronUp } from 'lucide-react';

import { MapFogToolbar } from '../fog/MapFogToolbar';
import { MapBackgroundPanel } from './MapBackgroundPanel';
import { MapLightPicker } from './MapLightPicker';
import { MapMotionPanel } from './MapMotionPanel';
import { MapMoveColorPanel } from './MapMoveColorPanel';
import { MapWeatherPicker } from './MapWeatherPicker';
import { activeItemOf } from './palette-tools';

import { LookPanel } from '@/components/battle/map/look/LookPanel';
import { modeUiOf } from '@/components/battle/modes';
import { useHudSlot } from '@/components/battle/scene/layout/grid/hud-slot-context';
import { HUD_GLASS, HudButton, HudToolbar } from '@/components/hud';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import { HAZARD_DICE_PATTERN } from '@/lib/constants/battle';
import { DAMAGE_ELEMENT_OPTIONS } from '@/lib/constants/battle/damage';
import {
    type BattleMapScene,
    type MapTerrainTool,
    MAX_BARRIER_ROUNDS,
} from '@/lib/hooks/battle';
import { cn } from '@/lib/utils';

function TerrainFields({ tool }: { tool: MapTerrainTool }) {
    const t = useTranslations('battle.map.terrain');

    const tTypes = useTranslations('gameTerms.damageTypes');

    const { brush, setBrush } = tool;

    if (brush.kind === 'barrier')
        return (
            <Label
                variant="plain"
                className="flex items-center gap-1 text-hud-muted"
            >
                {t('rounds')}
                <NumberInput
                    aria-label={t('rounds')}
                    className="h-7 w-14 px-2 text-xs"
                    min={1}
                    max={MAX_BARRIER_ROUNDS}
                    emptyValue={1}
                    value={brush.rounds}
                    onChange={(rounds) => setBrush({ rounds })}
                />
            </Label>
        );

    if (brush.kind !== 'hazard') return null;

    return (
        <>
            <Input
                aria-label={t('hazardLabel')}
                placeholder={t('hazardDefault')}
                className="h-7 w-40 px-2 text-xs"
                maxLength={60}
                value={brush.label}
                onChange={(e) => setBrush({ label: e.target.value })}
            />
            <Input
                aria-label={t('damageDice')}
                aria-invalid={
                    brush.dice.trim() !== '' &&
                    !HAZARD_DICE_PATTERN.test(brush.dice.trim())
                }
                className="h-7 w-20 px-2 text-xs"
                maxLength={12}
                placeholder={t('noDamage')}
                value={brush.dice}
                onChange={(e) => setBrush({ dice: e.target.value })}
            />
            <Label
                variant="plain"
                className="flex items-center gap-1 text-hud-muted"
            >
                {t('type')}
                <SelectField
                    value={brush.damageType}
                    onValueChange={(damageType) => setBrush({ damageType })}
                    placeholder={t('type')}
                    options={DAMAGE_ELEMENT_OPTIONS.map(({ value }) => ({
                        value,
                        label: tTypes(value),
                    }))}
                    className="h-7 w-28 px-2 text-xs"
                />
            </Label>
        </>
    );
}

export function BrushSettingsCard({
    scene,
    phone,
    fogControls,
}: {
    scene: BattleMapScene;
    phone: boolean;
    fogControls?: ReactNode;
}) {
    const {
        terrainTool,
        fogTool,
        backgroundTool,
        motionTool,
        moveColorTool,
        modeTools,
        weatherTool,
        lightTool,
        lookTool,
    } = scene;

    const ui = modeUiOf(scene.map);

    const hasTerrainFields =
        !!terrainTool?.active &&
        (terrainTool.brush.kind === 'barrier' ||
            terrainTool.brush.kind === 'hazard');

    const content = [
        hasTerrainFields && terrainTool && (
            <HudToolbar key="terrain" className="max-w-full">
                <TerrainFields tool={terrainTool} />
            </HudToolbar>
        ),
        fogTool?.active && (
            <div key="fog" className="flex flex-col gap-1.5">
                <MapFogToolbar tool={fogTool} />
                {phone && fogControls}
            </div>
        ),
        backgroundTool?.active && (
            <MapBackgroundPanel key="background" tool={backgroundTool} />
        ),
        motionTool?.active && <MapMotionPanel key="motion" tool={motionTool} />,
        moveColorTool?.active && (
            <MapMoveColorPanel key="moveColor" tool={moveColorTool} />
        ),
        weatherTool?.active && (
            <MapWeatherPicker key="weather" tool={weatherTool} />
        ),
        lightTool?.active && <MapLightPicker key="light" tool={lightTool} />,
        lookTool?.active && (
            <div
                key="look"
                className={cn(HUD_GLASS, 'w-[320px] max-w-full rounded-xl p-3')}
            >
                <LookPanel look={lookTool.look} tool={lookTool.tool} />
            </div>
        ),
        modeTools?.paletteOpen && ui?.EditPalette && (
            <ui.EditPalette key="mode" tools={modeTools.raw} />
        ),
    ].filter(Boolean);

    if (content.length === 0) return null;

    // keyed by tool: a card collapsed for one tool must open again for the next
    return (
        <CollapsibleCard key={activeItemOf(scene)} phone={phone}>
            {content}
        </CollapsibleCard>
    );
}

// beside the palette, towards the middle of the screen
const CARD_AT = {
    left: 'top-0 left-[calc(var(--hud-palette-w)+0.5rem)] peer-data-flyout-open/palette:translate-x-[calc(var(--hud-palette-w)+0.375rem)]',
    right: 'top-0 right-[calc(var(--hud-palette-w)+0.5rem)] peer-data-flyout-open/palette:-translate-x-[calc(var(--hud-palette-w)+0.375rem)]',
    top: 'top-[calc(var(--hud-palette-w)+0.5rem)] left-0',
    bottom: 'bottom-[calc(var(--hud-palette-w)+0.5rem)] left-0',
};

function CollapsibleCard({
    phone,
    children,
}: {
    phone: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('battleDm.palette');

    const [collapsed, setCollapsed] = useState(false);

    const slot = useHudSlot();

    return (
        <div
            data-slot="brush-settings-card"
            className={
                phone
                    ? 'pointer-events-auto relative z-20 flex min-h-0 w-full flex-col gap-1.5'
                    : slot
                      ? cn(
                            'pointer-events-auto absolute z-20 flex max-h-[60vh] w-max max-w-[420px] flex-col gap-1.5',
                            CARD_AT[slot.side]
                        )
                      : 'pointer-events-auto absolute top-[4.5rem] left-[calc(0.75rem+var(--hud-palette-w)+0.5rem)] z-20 flex peer-data-flyout-open/palette:translate-x-[calc(var(--hud-palette-w)+0.375rem)] max-h-[max(8rem,calc(100%-4.5rem-14rem))] max-w-[min(420px,calc(100%-var(--hud-palette-w)-2rem))] flex-col gap-1.5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-left-2'
            }
        >
            <HudButton
                aria-label={t(collapsed ? 'showTool' : 'hideTool')}
                aria-expanded={!collapsed}
                onClick={() => setCollapsed((v) => !v)}
                className={cn(
                    HUD_GLASS,
                    'flex h-8 items-center gap-1.5 self-start rounded-xl px-3 text-sm text-[var(--ink)] hover:bg-white/10'
                )}
            >
                {t('showTool')}
                {collapsed ? (
                    <ChevronDown className="size-4" aria-hidden />
                ) : (
                    <ChevronUp className="size-4" aria-hidden />
                )}
            </HudButton>
            {!collapsed && (
                <div
                    data-slot="brush-settings-body"
                    className="flex min-h-0 flex-col gap-1.5 overflow-y-auto"
                >
                    {children}
                </div>
            )}
        </div>
    );
}
