import { Eraser, Hammer } from 'lucide-react';

import { createErasePointer, ERASE_FACTOR } from './erasePointer';
import { type PlaceGesture, startPlacing } from './placeGestures';
import { createPlaceGhost, type Scheduler } from './placeGhost';
import { ERASE_TOOL_ID, PLACE_TOOL_ID, settlementOf, type Toolkit, toSu } from './settlementToolkit';

import type { TerrainEditorApi, TerrainToolDef } from '@/lib/hooks/terrain';
import { PALETTE_FLAGS } from '@/lib/utils/terrain/settlement/edit/palette';
import { settlementScale } from '@/lib/utils/terrain/settlement/scene';

export { ERASE_TOOL_ID, PLACE_TOOL_ID } from './settlementToolkit';

const frameScheduler: Scheduler = (fn) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(fn);
    else fn();
};

export interface SettlementToolset {
    place: TerrainToolDef;
    erase: TerrainToolDef;
    onKey: (e: KeyboardEvent, api: TerrainEditorApi) => boolean;
}

/** Place/erase tools share one interaction state so Esc and the hotkeys reach an active drag. */
export function createSettlementTools(t: Toolkit, schedule: Scheduler = frameScheduler): SettlementToolset {
    let gesture: PlaceGesture | null = null;

    const ghost = createPlaceGhost(t, schedule, () => gesture !== null);

    const placePointer: TerrainToolDef['onPointer'] = (phase, p, api) => {
        const s = settlementOf(api);

        if (!s) return;

        const at = toSu(api.scene, p);

        if (phase === 'down') {
            t.setGhost(null);
            gesture = startPlacing({ t, api, s, at, force: !!p.alt });
        } else if (phase === 'move') {
            gesture?.move(api, s, at);
        } else if (gesture) {
            const done = gesture;

            gesture = null;
            t.setGhost(null);
            done.end(api, s, at);
        }
    };

    const cursorFor = (factor: number) => (api: TerrainEditorApi) =>
        settlementOf(api)
            ? { size: t.ref.current.rad * factor * settlementScale(api.scene), dashed: factor === ERASE_FACTOR }
            : null;

    const groupCursor = cursorFor(1);

    return {
        place: {
            id: PLACE_TOOL_ID,
            icon: Hammer,
            hotkey: 'B',
            group: 'objects',
            labelKey: 'location.tools.place',
            onPointer: placePointer,
            onHover: ghost.hover,
            cursor: (api) => {
                const { mode, brush } = t.ref.current;

                return mode === 'group' && PALETTE_FLAGS[brush].cl ? groupCursor(api) : null;
            },
        },
        erase: {
            id: ERASE_TOOL_ID,
            icon: Eraser,
            hotkey: 'E',
            group: 'erase',
            labelKey: 'location.tools.erase',
            onPointer: createErasePointer(t),
            cursor: cursorFor(ERASE_FACTOR),
        },
        onKey: (e) => {
            if (e.metaKey || e.ctrlKey || e.altKey) return false;

            const key = e.key.toLowerCase();

            const st = t.ref.current;

            if (key === 'escape') {
                if (!gesture?.cancellable) return false;

                gesture = null;
                t.setGhost(null);

                return true;
            }

            if (key === 'r') t.set({ rot: st.rot + (e.shiftKey ? Math.PI / 12 : Math.PI / 2) });
            else if (key === 'v') t.set({ vseed: st.vseed + 1 });
            else if (key === 'q') t.set({ mode: st.mode === 'click' ? 'group' : 'click' });
            else return false;

            ghost.rebuild();

            return true;
        },
    };
}
