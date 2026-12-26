import { isDocEmpty } from './doc';

import type { ScenarioSection } from '@/types/campaign/scenario';

export type TourAnchors = {
    section?: string;
    /** The first bound slide, battle, place or track: on a section head or on a row. */
    bindings?: { on: 'section' | 'row'; id: string };
    notesRow?: string;
};

/** Where the onboarding tour may point: only at what the reader has on screen. */
export function tourAnchors(
    sections: ScenarioSection[],
    shown: {
        section: (s: ScenarioSection) => boolean;
        bindings: boolean;
        notes: (rowId: string) => boolean;
    }
): TourAnchors {
    const visible = sections.filter(shown.section);

    const anchors: TourAnchors = { section: visible[0]?.id };

    for (const s of visible) {
        if (!anchors.bindings && shown.bindings && (s.marker || s.trackId))
            anchors.bindings = { on: 'section', id: s.id };

        for (const r of s.rows) {
            if (
                !anchors.bindings &&
                shown.bindings &&
                (r.slide || r.battleId || r.marker)
            )
                anchors.bindings = { on: 'row', id: r.id };

            if (!anchors.notesRow && shown.notes(r.id) && !isDocEmpty(r.notes))
                anchors.notesRow = r.id;
        }
    }

    return anchors;
}
