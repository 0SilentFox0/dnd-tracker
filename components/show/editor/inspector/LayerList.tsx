'use client';

import { useTranslations } from 'next-intl';

import { LayerProps } from './LayerProps';
import { LayerRow } from './LayerRow';

import { useNotify } from '@/lib/hooks/common';
import { type LayerEditing, useShowMediaSearch } from '@/lib/hooks/show';
import { bucketOf } from '@/lib/utils/show/layers/draft-layers';
import type { Slide } from '@/types/media/show';
import type { SlideLayer } from '@/types/media/show-layers';

const GROUPS = [
    { bucket: 6, title: 'groupReveals' },
    { bucket: 5, title: 'groupDrawings' },
    { bucket: 4, title: 'groupEffects' },
    { bucket: 3, title: 'groupOverlays' },
    { bucket: 2, title: 'groupAtmosphere' },
] as const;

function defaultName(
    te: ReturnType<typeof useTranslations<'showEditor'>>,
    layer: SlideLayer,
    n: number
) {
    return layer.type === 'effect'
        ? te(`effects.${layer.kind}.name`)
        : te(`layers.defaultName.${layer.type}`, { n });
}

export function LayerList({
    slide,
    edit,
    campaignId,
    phone = false,
}: {
    slide: Slide;
    edit: LayerEditing;
    campaignId: string;
    phone?: boolean;
}) {
    const te = useTranslations('showEditor');

    const notify = useNotify();

    const { lookup } = useShowMediaSearch(campaignId, '', false);

    const layers = slide.layers ?? [];

    const selectedId = edit.tools.selection?.layerId;

    const selected = layers.find((l) => l.id === selectedId);

    return (
        <div className="flex flex-col gap-3">
            {phone && (
                <p className="text-sm text-hud-muted">{te('layers.phoneHint')}</p>
            )}
            {layers.length === 0 && (
                <p className="text-sm text-hud-muted">{te('layers.empty')}</p>
            )}
            {GROUPS.map(({ bucket, title }) => {
                const peers = layers.filter((l) => bucketOf(l) === bucket);

                if (!peers.length) return null;

                return (
                    <section key={bucket} className="flex flex-col gap-0.5">
                        <h4 className="hud-label">{te(`layers.${title}`)}</h4>
                        {[...peers].reverse().map((layer) => (
                            <LayerRow
                                key={layer.id}
                                layer={layer}
                                label={
                                    layer.name ??
                                    defaultName(te, layer, peers.indexOf(layer) + 1)
                                }
                                place={{
                                    index: peers.indexOf(layer),
                                    count: peers.length,
                                }}
                                selected={layer.id === selectedId}
                                edit={edit}
                            />
                        ))}
                    </section>
                );
            })}
            {selected && (
                <LayerProps
                    layer={selected}
                    edit={edit}
                    media={{ lookup, notify }}
                />
            )}
        </div>
    );
}
