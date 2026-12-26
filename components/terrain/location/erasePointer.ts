import { settlementOf, type Spot, type Toolkit, toSu } from './settlementToolkit';

import type { TerrainEditorApi, TerrainToolDef } from '@/lib/hooks/terrain';
import { eraseAt, standingAnchor } from '@/lib/utils/terrain/settlement/edit/erase';
import { pickStanding, renderLookOf } from '@/lib/utils/terrain/settlement/oblique';
import type { Settlement } from '@/types/maps/terrain';

export const ERASE_FACTOR = 0.5;

const CLICK_SLOP = 8;

/** The painted look shows objects upright, so a press takes the one drawn under the cursor. */
function eraseStanding(s: Settlement, at: Spot) {
    const picked = pickStanding(s, [at.x, at.y]);

    const anchor = picked && standingAnchor(picked);

    return anchor ? eraseAt(s, anchor, 0.5, { trees: true, roads: false, fields: false }) : null;
}

/** Erases along the drag; the whole drag is one undo step. */
export function createErasePointer(t: Toolkit): TerrainToolDef['onPointer'] {
    let start: Settlement | null = null;

    let erased = 0;

    /** Set until the pointer leaves the clicked spot: a trembling click must not erase what was under the removed object. */
    let click: Spot | null = null;

    const commit = (api: TerrainEditorApi, result: ReturnType<typeof eraseAt> | null) => {
        if (!result?.hits) return false;

        erased += result.hits;
        api.updateScene({ settlement: result.next }, { undoable: false });

        return true;
    };

    const eraseUnder = (api: TerrainEditorApi, s: Settlement, at: Spot) => {
        const st = t.ref.current;

        commit(api, eraseAt(s, at, st.rad * ERASE_FACTOR, { trees: st.eraseTrees, roads: st.eraseRoads, fields: st.eraseFields }));
    };

    return (phase, p, api) => {
        const s = settlementOf(api);

        if (!s) return;

        const at = toSu(api.scene, p);

        if (phase === 'down') {
            start = s;
            erased = 0;
            click = at;

            if (renderLookOf(api.scene) === 'painted' && commit(api, eraseStanding(s, at))) return;

            eraseUnder(api, s, at);
        } else if (phase === 'move') {
            if (click && Math.hypot(at.x - click.x, at.y - click.y) < CLICK_SLOP) return;

            click = null;

            if (start) eraseUnder(api, s, at);
        } else if (start) {
            const before = start;

            start = null;

            if (erased > 0) api.updateScene({ settlement: s }, { before: { settlement: before } });
        }
    };
}
