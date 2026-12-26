import { LASER_FADE_MS, MARKER_PENDING_MS } from '@/lib/constants/media/show';
import { clamp } from '@/lib/utils/common/clamp';
import type {
    InkColor,
    InkWidth,
    ShowEphemeral,
} from '@/types/media/show-layers';

export interface InkChunk {
    i: number;
    at: number;
    pts: number[];
}

export interface InkStroke {
    id: string;
    mode: 'laser' | 'marker';
    color: InkColor;
    width: InkWidth;
    chunks: InkChunk[];
    lastAt: number;
    own: boolean;
}

type InkEvent = Extract<ShowEphemeral, { type: 'ink' }>;

export function addChunk(
    strokes: readonly InkStroke[],
    e: InkEvent,
    now: number,
    own: boolean
): InkStroke[] {
    const found = strokes.find((s) => s.id === e.strokeId);

    if (found?.chunks.some((c) => c.i === e.i)) return [...strokes];

    const chunks = [...(found?.chunks ?? []), { i: e.i, at: now, pts: e.pts }];

    chunks.sort((a, b) => a.i - b.i);

    const next: InkStroke = {
        id: e.strokeId,
        mode: e.mode,
        color: e.color,
        width: e.width,
        chunks,
        lastAt: now,
        own: found?.own ?? own,
    };

    return found
        ? strokes.map((s) => (s === found ? next : s))
        : [...strokes, next];
}

const expiresAt = (s: InkStroke) =>
    s.lastAt + (s.mode === 'laser' ? LASER_FADE_MS : MARKER_PENDING_MS);

export const nextInkExpiry = (strokes: readonly InkStroke[]): number | null =>
    strokes.length ? Math.min(...strokes.map(expiresAt)) : null;

export const expireInk = (
    strokes: readonly InkStroke[],
    now: number
): InkStroke[] => strokes.filter((s) => expiresAt(s) > now);

export const withoutStored = (
    strokes: readonly InkStroke[],
    storedIds: ReadonlySet<string>
): InkStroke[] => strokes.filter((s) => !storedIds.has(s.id));

export function strokePoints(
    s: InkStroke,
    now: number,
    stretchMs: number
): number[] {
    const out: number[] = [];

    for (const c of s.chunks) {
        if (stretchMs <= 0 || now - c.at >= stretchMs) {
            out.push(...c.pts);
            continue;
        }

        const n = c.pts.length / 2;

        const shown = clamp(Math.ceil((n * (now - c.at)) / stretchMs), 1, n);

        out.push(...c.pts.slice(0, shown * 2));
    }

    return out;
}

export const growing = (
    strokes: readonly InkStroke[],
    now: number,
    stretchMs: number
): boolean =>
    stretchMs > 0 &&
    strokes.some((s) => s.chunks.some((c) => now - c.at < stretchMs));
