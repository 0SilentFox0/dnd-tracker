import { z } from 'zod';

import { parseInput } from '@/lib/server/content/errors';
import { windowOf } from '@/lib/utils/api/page-of';

export const campaignWindowSchema = z.object({
    offset: z.number().int().min(0).default(0),
    limit: z.number().int().min(1).max(50).default(20),
});

export function windowItems(items: unknown[], raw: unknown) {
    const { offset, limit } = parseInput(campaignWindowSchema, raw);

    return windowOf(items, offset, limit);
}

export const CAMPAIGN_SETTINGS_SELECT = {
    id: true,
    name: true,
    description: true,
    kind: true,
    visibility: true,
    maxLevel: true,
    allowPlayerEdit: true,
    critChoiceByDm: true,
    acquaintancesEnabled: true,
    mapLibraryEnabled: true,
    status: true,
    friendlyFire: true,
    xpMultiplier: true,
    credits: true,
    updatedAt: true,
} as const;

export function safeSettings(row: Record<string, unknown>) {
    return Object.fromEntries(
        Object.keys(CAMPAIGN_SETTINGS_SELECT).map((key) => [key, row[key]])
    );
}

export const need = (write = true, sessionOnly = false) => ({
    access: 'dm' as const,
    scope: write ? ('campaign:write' as const) : ('campaign:read' as const),
    ...(sessionOnly && { sessionOnly: true as const }),
});
