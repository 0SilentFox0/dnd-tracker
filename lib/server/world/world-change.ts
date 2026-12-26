import type { HeroPos } from '@/lib/utils/world/travel';
import type {
    LayerInput,
    WorldViewInput,
} from '@/lib/utils/world/visibility/player-view';

/** One map with everything any viewer's view of it is built from. Server only: it holds the hidden parts too. */
export type WorldScene = Omit<
    WorldViewInput,
    'viewer' | 'reveals' | 'animUrl'
> & {
    reveals: (WorldViewInput['reveals'][number] & { id: string })[];
    /** Which hero has been to which map. */
    visited: { mapId: string; characterId: string }[];
    shownMapId?: string;
};

/** Every player's views of some maps, by user id: compared only, never sent. */
export type ViewSnapshot = { mapIds: string[]; views: Map<string, string> };

export type WorldChange =
    /** One map changed; `undo` turns the stored scene back into what it was. */
    | {
          kind: 'scene';
          undo: (scene: WorldScene) => WorldScene;
          travelled?: string[];
      }
    /** Heroes went from one map to another. */
    | { kind: 'crossing'; travelled: string[] }
    /** The map tree changed; `before` was taken ahead of the write. */
    | { kind: 'tree'; before: ViewSnapshot }
    /** A new picture of the map: whoever knows it also has it in the map list of their other views. */
    | { kind: 'picture' }
    /** Only the travel log changed. */
    | { kind: 'log'; travelled: string[] }
    | { kind: 'session' };

type Part = 'markers' | 'notes' | 'layers';

/**
 * One row was created (`old` = null), edited or deleted. What `old` does not name (the banner of a marker)
 * counts as unchanged.
 */
export const rowChange = <P extends Part>(
    part: P,
    id: string,
    old: WorldScene[P][number] | null
): WorldChange => ({
    kind: 'scene',
    undo: (scene) => {
        const rows: { id: string }[] = scene[part];

        const kept = rows.flatMap((row) =>
            row.id !== id ? [row] : old ? [{ ...row, ...old }] : []
        );

        return {
            ...scene,
            [part]:
                old && !rows.some((row) => row.id === id)
                    ? [...kept, old]
                    : kept,
        };
    },
});

/** The markers of a deleted layer are deleted with it or stay on the map without one. */
export function layerRemoval(
    layer: LayerInput,
    markerIds: string[]
): WorldChange {
    return {
        kind: 'scene',
        undo: (scene) => ({
            ...scene,
            layers: [...scene.layers, layer],
            markers: scene.markers.map((m) =>
                markerIds.includes(m.id) ? { ...m, layerId: layer.id } : m
            ),
        }),
    };
}

export function journeyChange(args: {
    mapId: string;
    travelled: string[];
    from: Map<string, HeroPos>;
    /** Reveals the travelled heroes had on this map before. */
    known: Set<string>;
}): WorldChange {
    const { mapId, travelled, from, known } = args;

    if (travelled.some((id) => from.get(id)?.mapId !== mapId))
        return { kind: 'crossing', travelled };

    return {
        kind: 'scene',
        travelled,
        undo: (scene) => ({
            ...scene,
            positions: scene.positions.map((p) => from.get(p.characterId) ?? p),
            reveals: scene.reveals.filter(
                (r) => !travelled.includes(r.characterId) || known.has(r.id)
            ),
        }),
    };
}
