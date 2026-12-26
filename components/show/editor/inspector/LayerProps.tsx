'use client';

import { useTranslations } from 'next-intl';
import { RefreshCw } from 'lucide-react';

import { HudSegmented } from '@/components/hud';
import { HudToolTile } from '@/components/hud/tool/HudToolTile';
import { SelectField } from '@/components/ui/select-field';
import { APPEARS } from '@/lib/constants/media/show';
import type { LayerEditing } from '@/lib/hooks/show';
import type {
    EffectIntensity,
    RevealCover,
    ShowMediaOption,
    SlideLayer,
} from '@/types/media/show-layers';

export interface LayerPropsProps {
    layer: SlideLayer;
    edit: LayerEditing;
    media: {
        lookup(ref: {
            type: 'character' | 'unit' | 'artifact' | 'acquaintance';
            id: string;
        }): Promise<ShowMediaOption | null>;
        notify(msg: string): void;
    };
}

export function LayerProps({ layer, edit, media }: LayerPropsProps) {
    const te = useTranslations('showEditor');

    if (layer.type === 'drawing')
        return (
            <p className="text-sm text-hud-muted">
                {te('layers.shapeCount', { count: layer.shapes.length })}
            </p>
        );

    if (layer.type === 'effect')
        return (
            <HudSegmented
                id={`fx-int-${layer.id}`}
                label={te('layers.intensity')}
                value={String(layer.intensity)}
                options={(['1', '2', '3'] as const).map((value, i) => ({
                    value,
                    label: te(
                        `layers.intensityOptions.${(['low', 'mid', 'high'] as const)[i]}`
                    ),
                }))}
                onValueChange={(v) =>
                    edit.actions.update(layer.id, {
                        intensity: Number(v) as EffectIntensity,
                    })
                }
            />
        );

    if (layer.type === 'reveal')
        return (
            <div className="flex flex-col gap-2">
                <HudSegmented
                    id={`cover-${layer.id}`}
                    label={te('layers.cover')}
                    value={layer.cover}
                    options={(['dark', 'fog'] as const).map((value) => ({
                        value,
                        label: te(`layers.coverOptions.${value}`),
                    }))}
                    onValueChange={(cover: RevealCover) =>
                        edit.actions.update(layer.id, { cover })
                    }
                />
                <p className="text-sm text-hud-muted">{te('layers.revealHint')}</p>
            </div>
        );

    if (layer.type !== 'image') return null;

    const { src } = layer;

    const refresh = async () => {
        if (src.kind !== 'content') return;

        const fresh = await media.lookup(src.ref);

        if (!fresh) return media.notify(te('layers.refreshFailed'));

        edit.actions.update(layer.id, {
            src: { ...src, url: fresh.imageUrl },
        });
    };

    return (
        <div className="flex items-center gap-2">
            <SelectField
                aria-label={te('layers.appear')}
                value={layer.appear}
                onValueChange={(value) =>
                    edit.actions.update(layer.id, {
                        appear: value as (typeof APPEARS)[number],
                    })
                }
                options={APPEARS.map((value) => ({
                    value,
                    label: te(`layers.appearOptions.${value}`),
                }))}
                className="min-w-0 flex-1"
            />
            {src.kind === 'content' && (
                <HudToolTile
                    variant="compact"
                    icon={RefreshCw}
                    label={{
                        name: te('layers.refresh.name'),
                        hint: te('layers.refresh.hint'),
                    }}
                    onClick={() => void refresh()}
                />
            )}
        </div>
    );
}
