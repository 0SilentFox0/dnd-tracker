'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/SwatchTile';
import { stampLookOf, WORLD_SCALES, type WorldScale, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import { type TerrainEditorApi, useStylePreviews } from '@/lib/hooks/terrain';
import { stylePreviewKey, type StylePreviewSpec } from '@/lib/utils/canvas/terrain/world/style-previews';
import { type StyleFrameDimension, styleFramePath } from '@/lib/utils/terrain/world/swatch-sprites';
import type { AtlasTone, StampLook, TerrainStyle } from '@/types/terrain';

const STYLES: TerrainStyle[] = ['color', 'ink'];

const LOOKS: StampLook[] = ['painted', 'schematic'];

const TONES: AtlasTone[] = ['inkarnate', 'bright'];

function Section({ title, children, hint }: { title: string; children: React.ReactNode; hint?: string }) {
    return (
        <section className="flex flex-col gap-1.5">
            <h3 className="hud-label">{title}</h3>
            {children}
            {hint && <p className="text-xs text-hud-muted">{hint}</p>}
        </section>
    );
}

export function WorldStylePanel({ api }: { api: TerrainEditorApi }) {
    const t = useTranslations('terrain.world');

    const style = api.scene.style;

    const look = stampLookOf(api.scene);

    const scale = worldScaleOf(api.scene);

    const tone = api.scene.atlasTone ?? 'inkarnate';

    const paintedColor = style === 'color' && look === 'painted';

    const current: StylePreviewSpec = { style, look, tone, scale };

    const [missingFrames, setMissingFrames] = useState<ReadonlySet<string>>(new Set());

    const cards = {
        look: LOOKS.map((value) => ({ dimension: 'look' as const, value, spec: { ...current, look: value } })),
        style: STYLES.map((value) => ({ dimension: 'style' as const, value, spec: { ...current, style: value } })),
        tone: TONES.map((value) => ({ dimension: 'tone' as const, value, spec: { ...current, tone: value } })),
        scale: WORLD_SCALES.map((value) => ({ dimension: 'scale' as const, value, spec: { ...current, scale: value } })),
    };

    const fallbackSpecs = Object.values(cards)
        .flat()
        .filter((c) => missingFrames.has(styleFramePath(c.dimension, c.value)))
        .map((c) => c.spec);

    const previews = useStylePreviews(fallbackSpecs);

    const card = (
        c: { dimension: StyleFrameDimension; value: Parameters<typeof styleFramePath>[1]; spec: StylePreviewSpec },
        label: string,
        active: boolean,
        onSelect: () => void,
        description?: string,
        disabled?: boolean
    ) => {
        const frame = styleFramePath(c.dimension, c.value);

        const missing = missingFrames.has(frame);

        return (
            <SwatchTile
                key={label}
                variant="card"
                label={label}
                description={description}
                active={active}
                disabled={disabled}
                src={missing ? previews.get(stylePreviewKey(c.spec)) : frame}
                unoptimized={missing}
                onImageError={() => setMissingFrames((prev) => new Set(prev).add(frame))}
                onSelect={onSelect}
            />
        );
    };

    return (
        <div className="flex flex-col gap-4">
            <Section title={t('map.sections.look')}>
                <SwatchGrid label={t('map.look.label')} cols={2}>
                    {cards.look.map((c) =>
                        card(
                            c,
                            t(`map.look.${c.value}`),
                            look === c.value,
                            () => api.updateScene({ stampLook: c.value }),
                            t(`map.desc.${c.value}`)
                        )
                    )}
                </SwatchGrid>
            </Section>
            <Section title={t('map.sections.palette')}>
                <SwatchGrid label={t('map.style.label')} cols={2}>
                    {cards.style.map((c) =>
                        card(
                            c,
                            t(`map.style.${c.value}`),
                            style === c.value,
                            () => api.updateScene({ style: c.value }),
                            t(`map.desc.${c.value}`)
                        )
                    )}
                </SwatchGrid>
            </Section>
            <Section title={t('map.sections.tone')} hint={paintedColor ? undefined : t('map.toneDisabled')}>
                <SwatchGrid label={t('map.tone.label')} cols={2}>
                    {cards.tone.map((c) =>
                        card(
                            c,
                            t(`map.tone.${c.value}`),
                            tone === c.value,
                            () => api.updateScene({ atlasTone: c.value }),
                            t(`map.desc.${c.value}`),
                            !paintedColor
                        )
                    )}
                </SwatchGrid>
            </Section>
            <Section title={t('map.sections.scale')}>
                <SwatchGrid label={t('scale.label')} cols={2}>
                    {cards.scale.map((c) =>
                        card(c, t(`scale.${c.value}`), scale === c.value, () => api.updateScene({ worldScale: c.value as WorldScale }))
                    )}
                </SwatchGrid>
            </Section>
        </div>
    );
}
