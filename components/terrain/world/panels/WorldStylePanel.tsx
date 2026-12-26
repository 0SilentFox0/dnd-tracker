'use client';

import { useTranslations } from 'next-intl';

import { SwatchGrid, SwatchTile } from '@/components/terrain/editor/panel/SwatchTile';
import { stampLookOf, WORLD_SCALES, type WorldScale, worldScaleOf } from '@/lib/constants/terrain/world-channels';
import type { TerrainEditorApi } from '@/lib/hooks/terrain';
import { type StyleFrameDimension, styleFramePath } from '@/lib/utils/terrain/world/swatch-sprites';
import type { AtlasTone, StampLook, TerrainStyle } from '@/types/maps/terrain';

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

    const card = (
        dimension: StyleFrameDimension,
        value: Parameters<typeof styleFramePath>[1],
        label: string,
        active: boolean,
        onSelect: () => void,
        description?: string,
        disabled?: boolean
    ) => (
        <SwatchTile
            key={label}
            card={{ description }}
            label={label}
            active={active}
            disabled={disabled}
            onSelect={onSelect}
            art={{ src: styleFramePath(dimension, value) }}
        />
    );

    return (
        <div className="flex flex-col gap-4">
            <Section title={t('map.sections.look')}>
                <SwatchGrid label={t('map.look.label')} cols={2}>
                    {LOOKS.map((value) =>
                        card(
                            'look',
                            value,
                            t(`map.look.${value}`),
                            look === value,
                            () => api.updateScene({ stampLook: value }),
                            t(`map.desc.${value}`)
                        )
                    )}
                </SwatchGrid>
            </Section>
            <Section title={t('map.sections.palette')}>
                <SwatchGrid label={t('map.style.label')} cols={2}>
                    {STYLES.map((value) =>
                        card(
                            'style',
                            value,
                            t(`map.style.${value}`),
                            style === value,
                            () => api.updateScene({ style: value }),
                            t(`map.desc.${value}`)
                        )
                    )}
                </SwatchGrid>
            </Section>
            <Section title={t('map.sections.tone')} hint={paintedColor ? undefined : t('map.toneDisabled')}>
                <SwatchGrid label={t('map.tone.label')} cols={2}>
                    {TONES.map((value) =>
                        card(
                            'tone',
                            value,
                            t(`map.tone.${value}`),
                            tone === value,
                            () => api.updateScene({ atlasTone: value }),
                            t(`map.desc.${value}`),
                            !paintedColor
                        )
                    )}
                </SwatchGrid>
            </Section>
            <Section title={t('map.sections.scale')}>
                <SwatchGrid label={t('scale.label')} cols={2}>
                    {WORLD_SCALES.map((value) =>
                        card('symbol-scale', value, t(`scale.${value}`), scale === value, () => api.updateScene({ worldScale: value as WorldScale }))
                    )}
                </SwatchGrid>
            </Section>
        </div>
    );
}
