import { notice, withoutKeys } from './scene-helpers';
import type { EditorCore, OpeningMaterial } from './types';

import type { EdgeEditing } from '@/lib/hooks/battle/map-tools/useEdgeStroke';
import type { MapArtScene } from '@/types/maps/battle-map';

/** A removed wall takes its opening with it. */
export const wallEditing = (
    scene: MapArtScene,
    {
        erase,
        material,
        commit,
    }: { erase: boolean; material: string } & Pick<EditorCore, 'commit'>
): EdgeEditing => ({
    existing: new Set(Object.keys(scene.walls)),
    ...(erase && { erase: true }),
    onCommit: (add, remove) => {
        const walls = { ...scene.walls };

        if (!erase) for (const k of add) walls[k] = material;

        for (const k of remove) delete walls[k];

        commit({
            ...scene,
            walls,
            openings: withoutKeys(scene.openings, remove),
        });
    },
});

/** Openings go only into walls. */
export const openingEditing = (
    scene: MapArtScene,
    {
        opening: { kind, material, locked },
        commit,
        setNotice,
    }: { opening: OpeningMaterial } & Pick<EditorCore, 'commit' | 'setNotice'>
): EdgeEditing => ({
    existing: new Set(Object.keys(scene.openings)),
    onCommit: (add, remove) => {
        const onWall = add.filter((k) => k in scene.walls);

        if (onWall.length < add.length) setNotice(notice('openingNeedsWall'));

        if (!onWall.length && !remove.length) return;

        const openings = withoutKeys(scene.openings, remove);

        for (const k of onWall)
            openings[k] = {
                kind,
                material,
                ...(kind === 'door' && locked && { locked: true }),
            };

        commit({ ...scene, openings });
    },
});
