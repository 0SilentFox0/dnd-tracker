import { z } from 'zod';

import { PAID_PLAN_IDS } from '@/lib/constants/platform/plans';

export const ADMIN_RANGES = ['7d', '30d', '90d'] as const;

export const adminRangeSchema = z.enum(ADMIN_RANGES);

export const adminOverviewQuerySchema = z.object({
    range: adminRangeSchema.default('30d'),
});

export const ADMIN_USER_SORTS = ['created', 'active', 'campaigns'] as const;

export const ADMIN_USER_FILTERS = [
    'all',
    'banned',
    'sharedIp',
    'inactive',
    'noCampaigns',
    'aiKey',
] as const;

export const adminUsersQuerySchema = z.object({
    q: z.string().trim().max(100).optional(),
    sort: z.enum(ADMIN_USER_SORTS).default('created'),
    filter: z.enum(ADMIN_USER_FILTERS).default('all'),
    cursor: z.string().optional(),
});

export const ADMIN_BAN_HOURS = [24, 168, 876000] as const;

export const banSchema = z.object({
    hours: z.union([z.literal(24), z.literal(168), z.literal(876000)]),
});

export const adminDeleteSchema = z.object({ email: z.string().email() });

export const adminSecurityQuerySchema = z.object({
    days: z.coerce
        .number()
        .pipe(z.union([z.literal(7), z.literal(30), z.literal(90)]))
        .default(30),
});

export const PLAN_GRANT_NOTE_MAX = 200;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const expiresAtSchema = z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'invalid date')
    .transform((v) =>
        DATE_ONLY.test(v) ? new Date(`${v}T23:59:59.999Z`) : new Date(v)
    )
    .refine((d) => d.getTime() > Date.now(), 'must be in the future');

export const planGrantSchema = z.object({
    plan: z.enum(PAID_PLAN_IDS),
    expiresAt: expiresAtSchema.nullish().transform((d) => d ?? null),
    note: z
        .string()
        .trim()
        .max(PLAN_GRANT_NOTE_MAX)
        .nullish()
        .transform((n) => n || null),
});

export type PlanGrantInput = z.infer<typeof planGrantSchema>;
