import { EMPTY_DOC } from './doc';

import { clamp } from '@/lib/utils/common/clamp';
import { shortId } from '@/lib/utils/common/short-id';
import type {
    ScenarioContent,
    ScenarioMarkerRef,
    ScenarioRow,
    ScenarioRowSlide,
    ScenarioSection,
} from '@/types/campaign/scenario';

export const newId = () => shortId(10);

export const emptyContent = (): ScenarioContent => ({
    legend: [],
    sections: [],
});

export const newRow = (): ScenarioRow => ({
    id: newId(),
    story: EMPTY_DOC,
    notes: EMPTY_DOC,
});

export const newSection = (title: string): ScenarioSection => ({
    id: newId(),
    title,
    played: false,
    rows: [newRow()],
});

const move = <T extends { id: string }>(
    list: T[],
    id: string,
    dir: -1 | 1
): T[] | null => {
    const from = list.findIndex((x) => x.id === id);

    const to = from + dir;

    if (from < 0 || to < 0 || to >= list.length) return null;

    const next = [...list];

    [next[from], next[to]] = [next[to], next[from]];

    return next;
};

const mapSection = (
    c: ScenarioContent,
    sectionId: string,
    fn: (s: ScenarioSection) => ScenarioSection
): ScenarioContent => ({
    ...c,
    sections: c.sections.map((s) => (s.id === sectionId ? fn(s) : s)),
});

export const pickLiveSection = (c: ScenarioContent): ScenarioSection | null =>
    c.sections.find((s) => !s.played) ?? null;

export const addSection = (
    c: ScenarioContent,
    title: string
): ScenarioContent => ({ ...c, sections: [...c.sections, newSection(title)] });

export const updateSection = (
    c: ScenarioContent,
    sectionId: string,
    patch: Partial<Omit<ScenarioSection, 'id' | 'rows'>>
): ScenarioContent => mapSection(c, sectionId, (s) => ({ ...s, ...patch }));

export const removeSection = (
    c: ScenarioContent,
    sectionId: string
): ScenarioContent => ({
    ...c,
    sections: c.sections.filter((s) => s.id !== sectionId),
});

export function moveSection(
    c: ScenarioContent,
    sectionId: string,
    dir: -1 | 1
): ScenarioContent {
    const sections = move(c.sections, sectionId, dir);

    return sections ? { ...c, sections } : c;
}

export function moveSectionTo(
    c: ScenarioContent,
    sectionId: string,
    index: number
): ScenarioContent {
    const from = c.sections.findIndex((s) => s.id === sectionId);

    const to = clamp(index, 0, c.sections.length - 1);

    if (from < 0 || from === to) return c;

    const sections = [...c.sections];

    sections.splice(to, 0, ...sections.splice(from, 1));

    return { ...c, sections };
}

export const addRow = (
    c: ScenarioContent,
    sectionId: string
): ScenarioContent =>
    mapSection(c, sectionId, (s) => ({ ...s, rows: [...s.rows, newRow()] }));

export const updateRow = (
    c: ScenarioContent,
    sectionId: string,
    rowId: string,
    patch: Partial<Omit<ScenarioRow, 'id'>>
): ScenarioContent =>
    mapSection(c, sectionId, (s) => ({
        ...s,
        rows: s.rows.map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
    }));

export const removeRow = (
    c: ScenarioContent,
    sectionId: string,
    rowId: string
): ScenarioContent =>
    mapSection(c, sectionId, (s) => ({
        ...s,
        rows: s.rows.filter((r) => r.id !== rowId),
    }));

export function moveRow(
    c: ScenarioContent,
    sectionId: string,
    rowId: string,
    dir: -1 | 1
): ScenarioContent {
    const section = c.sections.find((s) => s.id === sectionId);

    const rows = section && move(section.rows, rowId, dir);

    return rows ? mapSection(c, sectionId, (s) => ({ ...s, rows })) : c;
}

function without<T extends object>(row: T, key: keyof T): T {
    const next = { ...row };

    delete next[key];

    return next;
}

export const setRowSlide = (
    c: ScenarioContent,
    sectionId: string,
    rowId: string,
    slide: ScenarioRowSlide | undefined
): ScenarioContent =>
    mapSection(c, sectionId, (s) => ({
        ...s,
        rows: s.rows.map((r) =>
            r.id !== rowId ? r : slide ? { ...r, slide } : without(r, 'slide')
        ),
    }));

export const setRowBattle = (
    c: ScenarioContent,
    sectionId: string,
    rowId: string,
    battleId: string | undefined
): ScenarioContent =>
    mapSection(c, sectionId, (s) => ({
        ...s,
        rows: s.rows.map((r) =>
            r.id !== rowId
                ? r
                : battleId
                  ? { ...r, battleId }
                  : without(r, 'battleId')
        ),
    }));

export const setRowMarker = (
    c: ScenarioContent,
    sectionId: string,
    rowId: string,
    marker: ScenarioMarkerRef | undefined
): ScenarioContent =>
    mapSection(c, sectionId, (s) => ({
        ...s,
        rows: s.rows.map((r) =>
            r.id !== rowId
                ? r
                : marker
                  ? { ...r, marker }
                  : without(r, 'marker')
        ),
    }));

export const setSectionMarker = (
    c: ScenarioContent,
    sectionId: string,
    marker: ScenarioMarkerRef | undefined
): ScenarioContent =>
    mapSection(c, sectionId, (s) =>
        marker ? { ...s, marker } : without(s, 'marker')
    );

export const setSectionTrack = (
    c: ScenarioContent,
    sectionId: string,
    trackId: string | undefined
): ScenarioContent =>
    mapSection(c, sectionId, (s) =>
        trackId ? { ...s, trackId } : without(s, 'trackId')
    );

export const setCover = (
    c: ScenarioContent,
    cover: ScenarioContent['cover']
): ScenarioContent => (cover ? { ...c, cover } : without(c, 'cover'));

/** The row a section-level "add" binds to: the focused one if free, else the first free one. */
export const bindTargetRow = (
    s: ScenarioSection,
    focusedRowId: string | null,
    binding: 'slide' | 'battleId' | 'marker'
): string | undefined => {
    const free = s.rows.filter((r) => !r[binding]);

    return (free.find((r) => r.id === focusedRowId) ?? free[0])?.id;
};
