import { missingFor, PLACE_TOOL_ID, settlementOf, shoreOfPaint, type Toolkit, toSu } from './settlementToolkit';

import type { TerrainEditorApi, TerrainPoint } from '@/lib/hooks/terrain';
import { makeBundle } from '@/lib/utils/terrain/settlement/edit/bundle';
import { PALETTE_FLAGS } from '@/lib/utils/terrain/settlement/edit/palette';
import { type PlaceReason, validate } from '@/lib/utils/terrain/settlement/edit/validate';

export type Scheduler = (fn: () => void) => void;

/** Preview under the cursor of what a click would place; built once per frame. */
export function createPlaceGhost(t: Toolkit, schedule: Scheduler, pressed: () => boolean) {
    let last: { p: TerrainPoint; api: TerrainEditorApi } | null = null;

    let queued = false;

    const show = (p: TerrainPoint, api: TerrainEditorApi) => {
        const s = settlementOf(api);

        const st = t.ref.current;

        const flags = PALETTE_FLAGS[st.brush];

        if (!s || api.tool !== PLACE_TOOL_ID || pressed() || flags.line || (st.mode === 'group' && flags.cl)) return t.setGhost(null);

        const at = toSu(api.scene, p);

        if (at.x < 0 || at.y < 0 || at.x > s.w || at.y > s.h) return t.setGhost(null);

        const painted = shoreOfPaint(api);

        const bundle = makeBundle(s, st.brush, at.x, at.y, st, { seed: st.vseed, painted });

        const reason: PlaceReason | null = !bundle ? missingFor(st.brush) : st.brush === 'dock' ? null : validate(s, bundle, painted);

        t.setGhost({ bundle, reason, at });
    };

    const rebuild = () => {
        if (last) show(last.p, last.api);
    };

    return {
        rebuild,
        hover(p: TerrainPoint | null, api: TerrainEditorApi) {
            if (!p) {
                last = null;

                return t.setGhost(null);
            }

            last = { p, api };

            if (queued) return;

            queued = true;
            schedule(() => {
                queued = false;
                rebuild();
            });
        },
    };
}
