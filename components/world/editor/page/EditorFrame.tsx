'use client';

import { EditorBody } from './EditorBody';
import { EditorMobileDialogs } from './EditorMobileDialogs';
import type { EditorFlags, EditorPage, EditorParts } from './types';

import { DmMarkerBubble } from '@/components/world/editor/DmMarkerBubble';
import { EnemyCard } from '@/components/world/editor/EnemyCard';
import { LayersPanel } from '@/components/world/editor/layers/LayersPanel';
import { WorldMapSettings } from '@/components/world/editor/maps/WorldMapSettings';
import { WorldMarkerPanel } from '@/components/world/editor/panels/WorldMarkerPanel';
import { MapTree } from '@/components/world/nav/MapTree';
import { NewMapButton } from '@/components/world/nav/NewMapButton';
import { TrailBubble } from '@/components/world/nav/TrailBubble';
import { pickCard } from '@/lib/utils/world/pick-card';
import type { WorldMapDetail } from '@/types/campaign/world';

function buildParts(page: EditorPage, d: WorldMapDetail): EditorParts {
    const { editor, trail, isDesktop, campaignId, mapId } = page;

    const { eyes } = editor.tools;

    const { card, enemy, layers } = editor;

    const { marker } = card;

    return {
        mapTree: (
            <MapTree
                maps={
                    eyes.asHeroId
                        ? (eyes.view.data?.maps ?? [])
                        : (editor.data.maps.data ?? [])
                }
                activeId={mapId}
                onOpen={(id) => {
                    editor.actions.openMap(id);

                    if (!isDesktop) editor.dialogs.tree.set(false);
                }}
                footer={
                    eyes.asHeroId ? null : (
                        <NewMapButton
                            onClick={() => editor.dialogs.create.set(true)}
                        />
                    )
                }
            />
        ),
        layersPanel: (
            <LayersPanel
                campaignId={campaignId}
                layers={layers.items}
                activeId={layers.active.id}
                onActive={layers.active.set}
                heroes={editor.data.roster.heroes}
                imageEdit={layers.imageEdit}
            />
        ),
        panel: marker ? (
            <WorldMarkerPanel />
        ) : (
            <WorldMapSettings key={d.map.id} />
        ),
        bubble:
            card.open && marker ? (
                <DmMarkerBubble
                    key={marker.id}
                    marker={marker}
                    actions={{
                        onClose: editor.selected.close,
                    }}
                />
            ) : null,
        enemyCard:
            enemy.selected && enemy.card ? (
                <EnemyCard
                    key={enemy.selected.id}
                    enemy={enemy.selected}
                    actions={enemy.card.actions}
                    campaignId={campaignId}
                    embedded={!isDesktop}
                />
            ) : null,
        trailBubble: trail.selected ? (
            <TrailBubble
                selected={trail.selected}
                embedded={!isDesktop}
                onClose={trail.clear}
            />
        ) : null,
    };
}

export function EditorFrame({
    page,
    d,
}: {
    page: EditorPage;
    d: WorldMapDetail;
}) {
    const { editor, trail, isDesktop } = page;

    const parts = buildParts(page, d);

    const { enemy, layers, dialogs } = editor;

    const building =
        editor.tools.drawing.tool === 'select' && !editor.tools.eyes.asHeroId;

    const flags: EditorFlags = {
        treeShown: dialogs.tree.open === true,
        layersShown:
            editor.tools.mode.value === 'build' &&
            !editor.tools.eyes.asHeroId &&
            layers.panel.open,
        detailsOpen: building && dialogs.details.open,
    };

    const card = pickCard({
        isDesktop,
        trail:
            parts.trailBubble && trail.selected
                ? { node: trail.selected.node, content: parts.trailBubble }
                : null,
        marker:
            parts.enemyCard && enemy.card
                ? { point: enemy.card.point, content: parts.enemyCard }
                : { point: editor.card.point, content: parts.bubble },
    });

    return (
        <>
            <div className="world-game-editor-frame">
                <EditorBody
                    page={page}
                    d={d}
                    card={card}
                    parts={parts}
                    flags={flags}
                />
            </div>
            {isDesktop ? null : (
                <EditorMobileDialogs
                    page={page}
                    d={d}
                    parts={parts}
                    flags={flags}
                />
            )}
        </>
    );
}
