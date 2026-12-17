'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { ROOF_IDS } from '@/lib/constants/terrain/materials/location';
import type { BuildingSettings } from '@/lib/hooks/terrain-location';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { BuildingDraft } from '@/lib/utils/terrain/buildings/placement';
import type { Building } from '@/types/terrain';

const KINDS: NonNullable<Building['kind']>[] = [
    'house',
    'hall',
    'tower',
    'temple',
    'dock',
    'wall-tower',
];

const SHAPES: Building['shape'][] = ['rect', 'L', 'round'];

const FLOORS = ['1', '2', '3'];

interface Props {
    settings: BuildingSettings;
    onDraft(patch: Partial<BuildingDraft>): void;
    onSnap(snap: boolean): void;
    blocked?: boolean;
    selected?: boolean;
}

export function BuildingSettingsPanel({ settings, onDraft, onSnap, blocked = false, selected = false }: Props) {
    const t = useTranslations('terrain.location.building');

    const tAll = useTranslator('terrain');

    const id = useId();

    const { draft, snap } = settings;

    return (
        <div className="flex flex-col gap-3">
            <Label className="hud-label">{t('title')}</Label>
            <SelectField
                aria-label={t('kind')}
                value={draft.kind ?? 'house'}
                onValueChange={(kind) => onDraft({ kind: kind as Building['kind'] })}
                options={KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
            />
            <SelectField
                aria-label={t('shape')}
                value={draft.shape}
                onValueChange={(shape) => onDraft({ shape: shape as Building['shape'] })}
                options={SHAPES.map((s) => ({ value: s, label: t(`shapes.${s}`) }))}
            />
            <SelectField
                aria-label={t('roof')}
                value={draft.roof}
                onValueChange={(roof) => onDraft({ roof })}
                options={ROOF_IDS.map((r) => ({ value: r, label: tAll(`materials.${r}`) }))}
            />
            <SelectField
                aria-label={t('floors')}
                value={String(draft.floors ?? 1)}
                onValueChange={(v) => onDraft({ floors: Number(v) as 1 | 2 | 3 })}
                options={FLOORS.map((f) => ({ value: f, label: f }))}
            />
            <SwitchField id={`${id}-snap`} label={t('snap')} checked={snap} onCheckedChange={onSnap} />
            <p className="text-xs opacity-70">{t('hint')}</p>
            {selected && (
                <p role="status" className="text-xs">
                    {t('selected')}
                </p>
            )}
            {blocked && (
                <p role="status" className="text-xs text-destructive">
                    {t('blocked')}
                </p>
            )}
        </div>
    );
}
