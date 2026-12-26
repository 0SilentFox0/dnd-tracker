import { z } from 'zod';

import { MAP_LIMITS } from '@/lib/constants/battle/map-limits';
import { edgeOnGrid } from '@/lib/utils/battle/grid/obstacles/edge-keys';

const cellIndex = z.number().int().min(0).max(MAP_LIMITS.tileMaxSide - 1);

/** A cell of the largest map; whether the map at hand has it is up to the engine. */
export const mapCellSchema = z.object({ x: cellIndex, y: cellIndex });

/** `abort` lets a large input stop at the first malformed key, see safeParseInput */
export const edgeKeySchema = z
    .string()
    .regex(/^\d+:\d+:(e|s|n|ne|se)$/, { abort: true });

export const squareEdgeKeySchema = edgeKeySchema.refine((k) =>
    edgeOnGrid('square', k)
);

export const cellKeySchema = z
    .string()
    .regex(/^\d+:\d+$/, { abort: true });
