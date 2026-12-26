'use client';

import { useTranslations } from 'next-intl';
import { ImagePlus, Move } from 'lucide-react';

import { FieldRow } from '../FieldRow';
import { ICON_OPTIONS } from '../marker-icon-options';
import { MarkerColorField } from '../MarkerColorField';
import { OpacityRange } from '../OpacityRange';
import { LayerHeroPicker } from './LayerHeroPicker';

import { Button } from '@/components/ui/button';
import { FileButton } from '@/components/ui/file-button';
import { SelectField } from '@/components/ui/select-field';
import { LAYER_ZONE_LABELS } from '@/lib/constants/campaign/world';
import type { useLayerForm } from '@/lib/hooks/world';
import type {
    LayerVisibility,
    LayerZoneLabels,
    WorldLayer,
} from '@/types/campaign/world';
import type { RosterHero } from '@/types/characters/roster';

const VISIBILITIES: LayerVisibility[] = ['dm', 'all', 'heroes'];

interface LayerTabProps {
    layer: WorldLayer;
    form: ReturnType<typeof useLayerForm>;
}

export function LayerAppearanceTab({ layer, form }: LayerTabProps) {
    const t = useTranslations('world.layers');

    const tm = useTranslations('world');

    return (
        <>
            <FieldRow label={t('color')}>
                <MarkerColorField
                    label={t('color')}
                    color={form.colorValue}
                    isCustom={form.isCustomColor}
                    onPick={form.pickColor}
                    onReset={form.resetColor}
                />
            </FieldRow>
            <FieldRow label={t('icon')}>
                <SelectField
                    aria-label={t('icon')}
                    value={layer.icon ?? ''}
                    onValueChange={(v) => void form.setIcon(v || null)}
                    allowNone
                    noneLabel={t('iconNone')}
                    options={ICON_OPTIONS.map(({ value }) => ({
                        value,
                        label: tm(`markerKinds.${value}`),
                    }))}
                />
            </FieldRow>
            <FieldRow label={t('zoneOpacity')}>
                <OpacityRange
                    label={t('zoneOpacity')}
                    value={form.zoneOpacity.value}
                    min={form.zoneOpacity.min}
                    onChange={form.zoneOpacity.change}
                />
                {form.zoneOpacity.isCustom ? (
                    <Button
                        type="button"
                        variant="ghost"
                        className="shrink-0"
                        onClick={form.zoneOpacity.reset}
                    >
                        {t('zoneOpacityReset')}
                    </Button>
                ) : null}
            </FieldRow>
            <FieldRow label={t('zoneLabels.label')}>
                <SelectField
                    aria-label={t('zoneLabels.label')}
                    value={layer.zoneLabels}
                    onValueChange={(v) =>
                        void form.setZoneLabels(v as LayerZoneLabels)
                    }
                    options={LAYER_ZONE_LABELS.map((v) => ({
                        value: v,
                        label: t(`zoneLabels.${v}`),
                    }))}
                />
            </FieldRow>
        </>
    );
}

export function LayerAccessTab({
    layer,
    form,
    heroes,
}: LayerTabProps & { heroes: Pick<RosterHero, 'id' | 'name'>[] }) {
    const t = useTranslations('world.layers');

    return (
        <>
            <FieldRow label={t('visibility.label')}>
                <SelectField
                    aria-label={t('visibility.label')}
                    value={layer.visibility}
                    onValueChange={(v) =>
                        void form.setVisibility(v as LayerVisibility)
                    }
                    options={VISIBILITIES.map((v) => ({
                        value: v,
                        label: t(`visibility.${v}`),
                    }))}
                />
            </FieldRow>
            {layer.visibility === 'heroes' ? (
                <LayerHeroPicker
                    heroes={heroes}
                    selected={form.heroIds}
                    onToggle={(id, on) => void form.toggleHero(id, on)}
                />
            ) : null}
        </>
    );
}

export function LayerImageTab({
    layer,
    form,
    placing,
}: LayerTabProps & { placing: { on: boolean; toggle(): void } }) {
    const t = useTranslations('world.layers');

    return (
        <>
            <div className="flex flex-wrap items-center gap-2">
                <FileButton
                    variant="outline"
                    accept="image/*"
                    inputLabel={t('image.upload')}
                    disabled={form.uploading}
                    onFile={(file) => void form.uploadImage(file)}
                >
                    <ImagePlus className="size-4" aria-hidden />
                    {form.uploading
                        ? t('image.uploading')
                        : layer.imageUrl
                          ? t('image.replace')
                          : t('image.upload')}
                </FileButton>
                {layer.imageUrl ? (
                    <>
                        <Button
                            variant={placing.on ? 'default' : 'outline'}
                            aria-pressed={placing.on}
                            onClick={placing.toggle}
                        >
                            <Move className="size-4" aria-hidden />
                            {placing.on
                                ? t('image.positionDone')
                                : t('image.position')}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => void form.clearImage()}
                        >
                            {t('image.remove')}
                        </Button>
                    </>
                ) : null}
            </div>
            {layer.imageUrl ? (
                <FieldRow label={t('opacity')}>
                    <OpacityRange
                        label={t('opacity')}
                        value={form.opacity}
                        min={form.opacityRange.min}
                        max={form.opacityRange.max}
                        onChange={form.changeOpacity}
                    />
                </FieldRow>
            ) : null}
        </>
    );
}
