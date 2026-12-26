'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Crosshair, Plus } from 'lucide-react';

import { useWorldEditorContext } from '../WorldEditorContext';
import { LayerRow } from './LayerRow';

import '../panels/world-panels.css';
import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { MAX_WORLD_LAYERS } from '@/lib/constants/campaign/world';
import type { WorldLayer } from '@/types/campaign/world';
import type { RosterHero } from '@/types/characters/roster';

interface LayersPanelProps {
    campaignId: string;
    layers: WorldLayer[];
    activeId: string | null;
    onActive(id: string | null): void;
    heroes: Pick<RosterHero, 'id' | 'name'>[];
    imageEdit: { layerId: string | null; set(id: string | null): void };
}

export function LayersPanel({
    campaignId,
    layers,
    activeId,
    onActive,
    heroes,
    imageEdit,
}: LayersPanelProps) {
    const t = useTranslations('world.layers');

    const [selectedId, setSelectedId] = useState<string | null>(null);

    const { detail, editor } = useWorldEditorContext();

    const ops = editor.layers;

    const mapAspect = detail ? detail.map.width / detail.map.height : 1;

    const counts = new Map<string, number>();

    for (const m of detail?.markers ?? [])
        if (m.layerId) counts.set(m.layerId, (counts.get(m.layerId) ?? 0) + 1);

    const selected =
        layers.find((layer) => layer.id === (selectedId ?? activeId)) ??
        layers[0];

    const editorRow = (layer: WorldLayer) => (
        <LayerRow
            key={layer.id}
            campaignId={campaignId}
            layer={layer}
            ops={ops}
            heroes={heroes}
            markerCount={counts.get(layer.id) ?? 0}
            mapAspect={mapAspect}
            state={{
                active: activeId === layer.id,
                onActivate: () => {
                    setSelectedId(layer.id);

                    onActive(activeId === layer.id ? null : layer.id);
                },
                editingImage: imageEdit.layerId === layer.id,
                onToggleImageEdit: () =>
                    imageEdit.set(
                        imageEdit.layerId === layer.id ? null : layer.id
                    ),
            }}
        />
    );

    return (
        <section
            aria-label={t('title')}
            className="world-layer-manager"
        >
            <div className="flex items-center justify-between gap-2">
                <h3 className="world-layer-title hud-sc text-lg text-hud-ink">
                    {t('title')}
                </h3>
                <Button
                    variant="outline"
                    disabled={layers.length >= MAX_WORLD_LAYERS}
                    title={
                        layers.length >= MAX_WORLD_LAYERS
                            ? t('limit')
                            : undefined
                    }
                    onClick={() =>
                        void ops.create.mutateOk({
                            name: t('defaultName', { n: layers.length + 1 }),
                        })
                    }
                >
                    <Plus className="size-4" aria-hidden />
                    {t('add')}
                </Button>
            </div>
            {layers.length === 0 ? (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            ) : selected ? (
                <>
                    <ul className="world-layer-list">
                        {layers.map((layer) => (
                            <li key={layer.id}>
                                <HudButton
                                    type="button"
                                    className="world-layer-select"
                                    aria-pressed={layer.id === selected.id}
                                    onClick={() => setSelectedId(layer.id)}
                                >
                                    <span
                                        aria-hidden
                                        className="world-layer-color"
                                        style={{
                                            backgroundColor:
                                                layer.color ??
                                                'var(--color-hud-muted)',
                                        }}
                                    />
                                    <span className="min-w-0 flex-1 text-left break-words">
                                        {layer.name}
                                    </span>
                                    {layer.id === activeId && (
                                        <Crosshair
                                            className="size-4 shrink-0 text-hud-muted"
                                            aria-label={t('active')}
                                        />
                                    )}
                                </HudButton>
                            </li>
                        ))}
                    </ul>
                    <ul>{editorRow(selected)}</ul>
                </>
            ) : null}
        </section>
    );
}
