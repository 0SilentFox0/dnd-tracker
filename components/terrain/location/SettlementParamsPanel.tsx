'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { ERASE_TOOL_ID } from './settlementTools';

import { HudSegmented } from '@/components/hud';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { Slider } from '@/components/ui/slider';
import { SwitchField } from '@/components/ui/switch-field';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import type { SettlementTools, SettlementToolState } from '@/lib/hooks/terrain-location';
import { useTranslator } from '@/lib/i18n/use-translator';
import { PALETTE_FLAGS } from '@/lib/utils/terrain/settlement/edit/palette';

const ROOFS = ['auto', 'thatch', 'shingle', 'terracotta', 'slate', 'moss', 'lead'] as const;

const SHAPES = ['auto', 'gable', 'hip', 'pyramid'] as const;

const ROADS = ['path', 'dirt', 'street'] as const;

interface Props {
    api: TerrainEditorApi;
    tools: Pick<SettlementTools, 'state' | 'set' | 'status'>;
}

export function SettlementParamsPanel({ api, tools }: Props) {
    const t = useTranslations('terrain.location');

    const tDynamic = useTranslator('terrain');

    const id = useId();

    const { state, set, status } = tools;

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

    const select = <K extends 'roof' | 'shape' | 'road'>(key: K, values: readonly string[], ns: string) => (
        <SelectField
            aria-label={tDynamic(`location.params.${key}`)}
            value={state[key]}
            onValueChange={(v) => set({ [key]: v } as Partial<SettlementToolState>)}
            options={values.map((v) => ({ value: v, label: tDynamic(`location.${ns}.${v}`) }))}
        />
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
                    { value: 'click', label: t('params.modes.click') },
                    { value: 'group', label: t('params.modes.group') },
                ]}
            />
            {state.mode === 'group' && !flags.cl && <p className="text-xs text-hud-muted">{t('hint.groupOnlyHouses')}</p>}
            {slider('dens', t('params.density'), { min: 0, max: 100, step: 1 }, 100)}
            {slider('rad', t('params.radius'), { min: 20, max: 160, step: 1 })}
            {slider('size', t('params.size'), { min: 60, max: 170, step: 1 }, 100)}
            <SwitchField id={`${id}-yards`} label={t('params.yards')} checked={state.yards} onCheckedChange={(v) => set({ yards: v })} />
            {select('roof', ROOFS, 'roofs')}
            {select('shape', SHAPES, 'shapes')}
            {state.brush === 'road' && select('road', ROADS, 'roads')}
            <p className="text-xs text-hud-muted">
                {t('params.rotation', { angle: Math.round(((state.rot * 180) / Math.PI) % 360) })} · {t('params.variant', { n: state.vseed })}
            </p>
            {status && (
                <p role="status" className="text-sm text-hud-crimson-fg">
                    {tDynamic(`location.reason.${status}`)}
                </p>
            )}
        </div>
    );
}
