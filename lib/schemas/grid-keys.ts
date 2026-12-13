import { z } from 'zod';

import { edgeOnGrid } from '@/lib/utils/battle/grid/edge-keys';

export const mapCellSchema = z.object({
    x: z.number().int().min(0).max(59),
    y: z.number().int().min(0).max(59),
});

export const edgeKeySchema = z.string().regex(/^\d+:\d+:(e|s|n|ne|se)$/);

export const squareEdgeKeySchema = edgeKeySchema.refine((k) =>
    edgeOnGrid('square', k)
);

export const cellKeySchema = z.string().regex(/^\d+:\d+$/);
