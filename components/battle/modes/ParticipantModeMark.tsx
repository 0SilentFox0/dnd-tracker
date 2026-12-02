'use client';

import { MAP_MODE_UI } from './registry';

const MARKS = Object.values(MAP_MODE_UI).flatMap((ui) =>
    ui.ParticipantMark ? [ui.ParticipantMark] : []
);

export function ParticipantModeMark({ className }: { className?: string }) {
    return MARKS.map((Mark, i) => <Mark key={i} className={className} />);
}
