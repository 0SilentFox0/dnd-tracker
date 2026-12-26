import { DEFAULT_ART } from '@/lib/constants/map-art/default-art';
import type { BattleMapConfig, MapLook } from '@/types/battle/grid';

/** Repaints only the painted cells and zones: floor 0 and no wall material leave the map's own picture. */
export const OVERLAY_LOOK: MapLook = { floor: 0, wall: '' };

export const isOverlayLook = (look: MapLook | undefined): boolean => look?.floor === 0;

/** A full floor hides the map picture and the walls drawn in it, so it needs a wall material. */
export const filledLook = (look: MapLook, floor: number): MapLook => ({
    ...look,
    floor,
    wall: look.wall || DEFAULT_ART.wall,
    paint: undefined,
    zones: [],
});

const overlays = new WeakMap<MapLook, MapLook>();

// Looks stored before floor 0 existed: a painted cell wrote the default floor for the whole map.
// A floor the DM chose (fill, wall pick, mode setup) always carries `zones`.
function asStored(look: MapLook): MapLook {
    if (look.zones || !look.paint) return look;

    if (look.floor !== DEFAULT_ART.floor || look.wall !== DEFAULT_ART.wall) return look;

    let overlay = overlays.get(look);

    if (!overlay) {
        overlay = { ...look, ...OVERLAY_LOOK };
        overlays.set(look, overlay);
    }

    return overlay;
}

export const mapLookOf = (
    map: Pick<BattleMapConfig, 'look' | 'maze'>
): MapLook | undefined => {
    // a mode's own look is a full one: its default floor and walls were written on purpose
    return map.look ? asStored(map.look) : map.maze?.look;
};
