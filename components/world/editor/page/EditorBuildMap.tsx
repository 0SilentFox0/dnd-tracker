'use client';

import type { EditorPage } from './types';

import { WorldToolHint } from '@/components/world/editor/WorldToolbar';
import { WorldMapView } from '@/components/world/map/WorldMapView';
import { CompassRose } from '@/components/world/marker-icons';
import { TargetMark } from '@/components/world/travel/TargetMark';
import type { PickedCard } from '@/lib/utils/world/pick-card';
import type { WorldMapDetail } from '@/types/campaign/world';

export function EditorBuildMap({
    page,
    d,
    card,
}: {
    page: EditorPage;
    d: WorldMapDetail;
    card: PickedCard | undefined;
}) {
    const { editor, trail, heroSelection, travel, isDesktop } = page;

    const { drawing, moveTarget, snap, mode } = editor.tools;

    const { layers, enemy, selected, handlers, view } = editor;

    const { tool } = drawing;

    const fsSlot = {
        full: view.fullscreen.full,
        toggle: view.fullscreen.toggle,
    };

    return (
        <div className="relative size-full">
            <CompassRose className="atlas-compass pointer-events-none absolute bottom-3 left-3 z-10 size-12 lg:size-16" />
            <WorldMapView
                key={d.map.id}
                detail={d}
                layers={{
                    items: layers.items,
                    hidden: layers.visibility.hidden,
                    edit:
                        mode.value === 'build'
                            ? {
                                  layerId: layers.imageEdit.layerId,
                                  onRectChange: layers.onRectChange,
                              }
                            : undefined,
                }}
                trails={{
                    trails: trail.trails,
                    sessions: trail.sessions,
                    visible: trail.visible,
                    selectedEntryId: trail.selected?.entryId,
                    onSelect: trail.select,
                }}
                units={{
                    heroes: d.heroes,
                    enemies: d.enemies,
                    dragHeroes:
                        tool === 'move'
                            ? {
                                  selected: heroSelection.selected,
                                  onDrop: (ids, to) =>
                                      !travel.isPending &&
                                      void travel.mutateOk({
                                          mapId: d.map.id,
                                          characterIds: ids,
                                          to,
                                          rest: 'none',
                                      }),
                              }
                            : undefined,
                }}
                selectedId={enemy.selected?.id ?? selected.id}
                edit={{ tool, draft: drawing.draft, snap }}
                compact={!isDesktop}
                handlers={handlers}
                focus={view.focus}
                className="rounded-none border-0"
                slots={{
                    mode: 'party',
                    fullscreen: fsSlot,
                    hint: (
                        <WorldToolHint
                            tool={tool}
                            vertices={drawing.draft.length}
                        />
                    ),
                    card,
                    overlay: (
                        <>
                            {tool === 'entry' ? (
                                <TargetMark
                                    point={{ x: d.map.entryX, y: d.map.entryY }}
                                />
                            ) : null}
                            {moveTarget.point ? (
                                <TargetMark point={moveTarget.point} />
                            ) : null}
                        </>
                    ),
                }}
            />
        </div>
    );
}
