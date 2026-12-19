'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Fence, MousePointerClick, SprayCan, X } from 'lucide-react';

import { ERASE_TOOL_ID } from './settlementTools';

import { HudSegmented } from '@/components/hud';
import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/SwatchTile';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { SwitchField } from '@/components/ui/switch-field';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { type SettlementTools, type SettlementToolState, useSettlementSwatches } from '@/lib/hooks/terrain-location';
import { useTranslator } from '@/lib/i18n/use-translator';
import { PALETTE_FLAGS, ROAD_IDS, ROOF_IDS, SHAPE_IDS } from '@/lib/utils/terrain/settlement/edit/palette';
import { renderLookOf } from '@/lib/utils/terrain/settlement/oblique';

interface Props {
    api: TerrainEditorApi;
    tools: Pick<SettlementTools, 'state' | 'set' | 'status'>;
}

const ICON = 'size-4';

export function SettlementParamsPanel({ api, tools }: Props) {
    const t = useTranslations('terrain.location');

    const tDynamic = useTranslator('terrain');

    const id = useId();

    const { state, set, status } = tools;

    const swatches = useSettlementSwatches(api.scene.style, renderLookOf(api.scene));

    const flags = PALETTE_FLAGS[state.brush];

    const erasing = api.tool === ERASE_TOOL_ID;

    const slider = (key: 'dens' | 'rad' | 'size', label: string, range: { min: number; max: number; step: number }, scale = 1) => (
        <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-${key}`} className="hud-label">
                {label}
            </Label>
            <Slider id={`${id}-${key}`} value={state[key] * scale} {...range} onValueChange={(v) => set({ [key]: v / scale })} />
        </div>
    );

    const tiles = <K extends 'roof' | 'shape' | 'road'>(key: K, values: readonly string[], ns: string) => (
        <div className="flex flex-col gap-1.5">
            <span className="hud-label">{tDynamic(`location.params.${key}`)}</span>
            <SwatchGrid label={tDynamic(`location.params.${key}`)} cols={4}>
                {values.map((v) => (
                    <SwatchTile
                        key={v}
                        label={tDynamic(`location.${ns}.${v}`)}
                        active={state[key] === v}
                        onSelect={() => set({ [key]: v } as Partial<SettlementToolState>)}
                        src={swatches.get(`${key}:${v}`)}
                        unoptimized
                        color="var(--hud-field)"
                    />
                ))}
            </SwatchGrid>
        </div>
    );

    if (erasing) {
        return (
            <div className="flex flex-col gap-2">
                <span className="hud-label">{t('params.erase')}</span>
                <SwitchField id={`${id}-trees`} label={t('params.eraseTrees')} checked={state.eraseTrees} onCheckedChange={(v) => set({ eraseTrees: v })} />
                <SwitchField id={`${id}-roads`} label={t('params.eraseRoads')} checked={state.eraseRoads} onCheckedChange={(v) => set({ eraseRoads: v })} />
                <SwitchField id={`${id}-fields`} label={t('params.eraseFields')} checked={state.eraseFields} onCheckedChange={(v) => set({ eraseFields: v })} />
                {slider('rad', t('params.radius'), { min: 20, max: 160, step: 1 })}
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-3">
            <HudSegmented
                id={`${id}-mode`}
                label={t('params.mode')}
                value={state.mode}
                onValueChange={(mode) => set({ mode })}
                options={[
                    { value: 'click', label: t('params.modes.click'), icon: <MousePointerClick className={ICON} aria-hidden /> },
                    { value: 'group', label: t('params.modes.group'), icon: <SprayCan className={ICON} aria-hidden /> },
                ]}
            />
            {state.mode === 'group' && !flags.cl && <p className="text-xs text-hud-muted">{t('hint.groupOnlyHouses')}</p>}
            {slider('dens', t('params.density'), { min: 0, max: 100, step: 1 }, 100)}
            {slider('rad', t('params.radius'), { min: 20, max: 160, step: 1 })}
            {slider('size', t('params.size'), { min: 60, max: 170, step: 1 }, 100)}
            <HudSegmented
                id={`${id}-yards`}
                label={t('params.yards')}
                value={state.yards ? 'on' : 'off'}
                onValueChange={(v) => set({ yards: v === 'on' })}
                options={[
                    { value: 'on', label: t('params.yardsOn'), icon: <Fence className={ICON} aria-hidden /> },
                    { value: 'off', label: t('params.yardsOff'), icon: <X className={ICON} aria-hidden /> },
                ]}
            />
            {tiles('roof', ROOF_IDS, 'roofs')}
            {tiles('shape', SHAPE_IDS, 'shapes')}
            {state.brush === 'road' && tiles('road', ROAD_IDS, 'roads')}
            <p className="flex flex-wrap items-center gap-x-3 text-xs text-hud-muted">
                <span>
                    <kbd className="rounded-sm border border-hud-faint-deco px-1">R</kbd> {t('params.rotation', { angle: Math.round(((state.rot * 180) / Math.PI) % 360) })}
                </span>
                <span>
                    <kbd className="rounded-sm border border-hud-faint-deco px-1">V</kbd> {t('params.variant', { n: state.vseed })}
                </span>
            </p>
            {status && (
                <p role="status" className="text-sm text-hud-crimson-fg">
                    {tDynamic(`location.reason.${status}`)}
                </p>
            )}
        </div>
    );
}
