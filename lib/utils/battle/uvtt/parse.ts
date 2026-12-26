import { base64Image } from './image';
import { UvttImportError } from './import-error';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';

const MAX_JSON_CHARS = 96 * 1024 * 1024;

const GEOMETRY_TOLERANCE = 0.16;

const EPSILON = 1e-9;

export type UvttImport = {
    image: string;
    imageWidth: number;
    imageHeight: number;
    cols: number;
    rows: number;
    backgroundCols: number;
    walls: string[];
    warnings: UvttWarning[];
    doors: Record<string, { open: boolean }>;
};

function record(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}

function finite(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value);
}

function point(value: unknown): [number, number] | null {
    if (Array.isArray(value) && finite(value[0]) && finite(value[1]))
        return [value[0], value[1]];

    const coordinates = record(value);

    return coordinates && finite(coordinates.x) && finite(coordinates.y)
        ? [coordinates.x, coordinates.y]
        : null;
}

function points(value: unknown): [number, number][] | null {
    if (!Array.isArray(value)) return null;

    if (value.length >= 4 && value.length % 2 === 0 && value.every(finite)) {
        const result: [number, number][] = [];

        for (let i = 0; i < value.length; i += 2)
            result.push([value[i], value[i + 1]]);

        return result;
    }

    const result = value.map(point);

    return result.length >= 2 && result.every((p) => p !== null)
        ? (result as [number, number][])
        : null;
}

export type UvttWarningCode =
    | 'outOfBounds'
    | 'border'
    | 'zeroLength'
    | 'diagonal'
    | 'portalSpan';

export type UvttWarning = { code: UvttWarningCode; count: number };

type EdgeResult = { edges: string[] } | { skip: UvttWarningCode };

function snap(lo: number, hi: number, max: number): [number, number] {
    return [
        Math.max(0, Math.floor(lo + GEOMETRY_TOLERANCE)),
        Math.min(max, Math.ceil(hi - GEOMETRY_TOLERANCE)),
    ];
}

function edgeAt(
    a: [number, number],
    b: [number, number],
    cols: number,
    rows: number,
    snapSingleEdge = false
): EdgeResult {
    if (
        [...a, ...b].some(
            (n, i) =>
                n < -GEOMETRY_TOLERANCE - EPSILON ||
                n > (i % 2 === 0 ? cols : rows) + GEOMETRY_TOLERANCE + EPSILON
        )
    )
        return { skip: 'outOfBounds' };

    const dx = b[0] - a[0];

    const dy = b[1] - a[1];

    const vertical =
        Math.abs(dx) <= GEOMETRY_TOLERANCE + EPSILON &&
        Math.abs(a[0] - Math.round(a[0])) <= GEOMETRY_TOLERANCE + EPSILON;

    const horizontal =
        Math.abs(dy) <= GEOMETRY_TOLERANCE + EPSILON &&
        Math.abs(a[1] - Math.round(a[1])) <= GEOMETRY_TOLERANCE + EPSILON;

    if (!vertical && !horizontal) return { skip: 'diagonal' };

    const [across, along, acrossMax, alongMax] = vertical
        ? [0, 1, cols, rows]
        : [1, 0, rows, cols];

    const line = Math.round((a[across] + b[across]) / 2);

    if (Math.abs(a[along] - b[along]) < 0.001) return { skip: 'zeroLength' };

    if (line <= 0 || line >= acrossMax) return { skip: 'border' };

    let [start, end] = snap(
        Math.min(a[along], b[along]),
        Math.max(a[along], b[along]),
        alongMax
    );

    if (
        snapSingleEdge &&
        end - start !== 1 &&
        Math.abs(b[along] - a[along]) <= 1 + GEOMETRY_TOLERANCE
    ) {
        start = Math.floor((a[along] + b[along]) / 2);
        end = start + 1;
    }

    const edges: string[] = [];

    for (let i = start; i < end; i++)
        edges.push(vertical ? `${line - 1}:${i}:e` : `${i}:${line - 1}:s`);

    return edges.length ? { edges } : { skip: 'zeroLength' };
}

class Warnings {
    private counts = new Map<UvttWarningCode, number>();

    add(code: UvttWarningCode) {
        this.counts.set(code, (this.counts.get(code) ?? 0) + 1);
    }

    list(): UvttWarning[] {
        return [...this.counts].map(([code, count]) => ({ code, count }));
    }
}

function segments(
    value: unknown,
    cols: number,
    rows: number,
    ppi: number,
    origin: [number, number],
    warnings: Warnings
): string[] {
    if (!Array.isArray(value))
        throw new UvttImportError('Wall geometry is missing or invalid.');

    const result = new Set<string>();

    for (const line of value) {
        const linePoints = points(line);

        const pixelCoordinates = Array.isArray(line) && line.every(finite);

        if (!linePoints)
            throw new UvttImportError(
                'A line of sight must contain at least two valid points.'
            );

        const gridPoints = linePoints.map(([x, y]) => [
            (x - origin[0]) / (pixelCoordinates ? ppi : 1),
            (y - origin[1]) / (pixelCoordinates ? ppi : 1),
        ]) as [number, number][];

        for (let i = 1; i < gridPoints.length; i++) {
            const found = edgeAt(gridPoints[i - 1], gridPoints[i], cols, rows);

            if ('skip' in found) warnings.add(found.skip);
            else for (const edge of found.edges) result.add(edge);
        }

        if (result.size > MAP_LIMITS.libraryMaxEdges)
            throw new UvttImportError(
                'The file contains more walls than this map can store.'
            );
    }

    return [...result];
}

export function parseUvtt(text: string): UvttImport {
    if (text.length > MAX_JSON_CHARS)
        throw new UvttImportError('The UVTT file is larger than 96 MiB.');

    let parsed: unknown;

    try {
        parsed = JSON.parse(text);
    } catch {
        throw new UvttImportError('The selected file is not valid JSON.');
    }

    const root = record(parsed);

    const resolution = record(root?.resolution);

    const size = record(resolution?.map_size);

    const originRaw = resolution?.map_origin;

    const origin = point(originRaw) ?? [0, 0];

    const ppi = resolution?.pixels_per_grid;

    if (
        !root ||
        !resolution ||
        !size ||
        !finite(size.x) ||
        !finite(size.y) ||
        !finite(ppi) ||
        ppi <= 0
    )
        throw new UvttImportError(
            'The UVTT file is missing valid resolution or pixels-per-grid data.'
        );

    const cols = Math.round(size.x);

    const rows = Math.round(size.y);

    if (
        Math.abs(cols - size.x) > 0.001 ||
        Math.abs(rows - size.y) > 0.001 ||
        cols < MAP_LIMITS.minSide ||
        rows < MAP_LIMITS.minSide ||
        cols > MAP_LIMITS.tileMaxSide ||
        rows > MAP_LIMITS.tileMaxSide
    )
        throw new UvttImportError(
            `Map dimensions must be between ${MAP_LIMITS.minSide} and ${MAP_LIMITS.tileMaxSide} cells.`
        );

    const image = base64Image(root.image);

    const backgroundCols = image.width / ppi;

    if (
        !Number.isFinite(backgroundCols) ||
        backgroundCols <= 0 ||
        backgroundCols > 200
    )
        throw new UvttImportError(
            'Pixels-per-grid produces an unsupported background scale.'
        );

    const warnings = new Warnings();

    const wallList = segments(
        root.line_of_sight ?? [],
        cols,
        rows,
        ppi,
        origin,
        warnings
    );

    const objects = segments(
        root.objects_line_of_sight ?? [],
        cols,
        rows,
        ppi,
        origin,
        warnings
    );

    const walls = new Set([...wallList, ...objects]);

    const doors: Record<string, { open: boolean }> = {};

    if (root.portals !== undefined && !Array.isArray(root.portals))
        throw new UvttImportError('Portal data is invalid.');

    for (const portal of (root.portals ?? []) as unknown[]) {
        const data = record(portal);

        const boundsRaw = data?.bounds;

        const bounds = points(boundsRaw);

        const pixelCoordinates =
            Array.isArray(boundsRaw) && boundsRaw.every(finite);

        if (!bounds || bounds.length !== 2)
            throw new UvttImportError('A portal is missing valid bounds.');

        const found = edgeAt(
            [
                (bounds[0][0] - origin[0]) / (pixelCoordinates ? ppi : 1),
                (bounds[0][1] - origin[1]) / (pixelCoordinates ? ppi : 1),
            ],
            [
                (bounds[1][0] - origin[0]) / (pixelCoordinates ? ppi : 1),
                (bounds[1][1] - origin[1]) / (pixelCoordinates ? ppi : 1),
            ],
            cols,
            rows,
            true
        );

        if ('skip' in found) {
            warnings.add(found.skip);

            continue;
        }

        if (found.edges.length !== 1) {
            warnings.add('portalSpan');

            continue;
        }

        doors[found.edges[0]] = { open: data?.closed === false };

        if (Object.keys(doors).length > MAP_LIMITS.doorsMax)
            throw new UvttImportError(
                'The file contains more doors than this map can store.'
            );
    }

    for (const edge of Object.keys(doors)) walls.delete(edge);

    return {
        image: image.src,
        imageWidth: image.width,
        imageHeight: image.height,
        cols,
        rows,
        backgroundCols,
        walls: [...walls],
        warnings: warnings.list(),
        doors,
    };
}
