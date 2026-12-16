'use client';

import { useTranslations } from 'next-intl';

import { LayerProps } from './LayerProps';
import { LayerRow } from './LayerRow';

import { useNotify } from '@/lib/hooks/common';
import { type LayerEditing, useShowMediaSearch } from '@/lib/hooks/show';
import { bucketOf } from '@/lib/utils/show/layers/draft-layers';
import type { Slide } from '@/types/show';
import type { SlideLayer } from '@/types/show-layers';

type Editable = SlideLayer & { type: 'drawing' | 'image' };

const isEditable = (l: SlideLayer): l is Editable =>
    l.type === 'drawing' || l.type === 'image';

const GROUPS = [
    { type: 'drawing', title: 'groupDrawings' },
    { type: 'image', title: 'groupOverlays' },
] as const;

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

    const layers = (slide.layers ?? []).filter(isEditable);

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
            {GROUPS.map(({ type, title }) => {
                const peers = layers.filter((l) => l.type === type);

                if (!peers.length) return null;

                const bucket = bucketOf(peers[0]);

                const inBucket = (slide.layers ?? []).filter(
                    (l) => bucketOf(l) === bucket
                );

                return (
                    <section key={type} className="flex flex-col gap-0.5">
                        <h4 className="hud-label">{te(`layers.${title}`)}</h4>
                        {[...peers].reverse().map((layer) => (
                            <LayerRow
                                key={layer.id}
                                layer={layer}
                                label={
                                    layer.name ??
                                    te(`layers.defaultName.${layer.type}`, {
                                        n:
                                            peers.indexOf(layer) + 1,
                                    })
                                }
                                place={{
                                    index: inBucket.indexOf(layer),
                                    count: inBucket.length,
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
