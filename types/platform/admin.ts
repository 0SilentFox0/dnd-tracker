import type { z } from 'zod';

import type { PaidPlanId, PlanId } from '@/lib/constants/platform/plans';
import type {
    adminRangeSchema,
    adminUsersQuerySchema,
    planGrantSchema,
} from '@/lib/schemas/account/admin';
import type { CohortRow } from '@/lib/utils/admin/cohorts';
import type { PlanSource } from '@/lib/utils/billing/plan';

export type PlanGrantBody = z.input<typeof planGrantSchema>;

export type AdminRange = z.infer<typeof adminRangeSchema>;

export type Tile = { value: number; delta: number | null };

export type Row = { key: string; n: number };

export type AdminOverview = {
    range: AdminRange;
    dataSince: string | null;
    tiles: {
        usersTotal: number;
        usersNew: Tile;
        usersDeleted: Tile;
        netGrowth: number;
        dau: number;
        wau: number;
        mau: number;
        stickiness: number | null;
        campaignsTotal: number;
        campaignsNew: Tile;
        templatesTotal: number;
        battles: Tile;
        withAiKey: number;
        activationRate: number | null;
    };
    series: {
        days: string[];
        signups: number[];
        deletions: number[];
        usersTotal: number[];
        dau: number[];
        wau: number[];
        mau: number[];
        campaigns: number[];
        battles: number[];
        characters: number[];
    };
    cohorts: CohortRow[];
    breakdowns: { locale: Row[]; system: Row[]; country: Row[] };
};

export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;

export type AdminUserPlan = {
    plan: PlanId;
    source: PlanSource;
    grant: {
        plan: PaidPlanId;
        expiresAt: string | null;
        note: string | null;
    } | null;
};

export type AdminUserRow = {
    id: string;
    email: string;
    displayName: string;
    avatar: string | null;
    createdAt: string;
    lastActiveAt: string | null;
    lastSignInAt: string | null;
    bannedUntil: string | null;
    campaignsDm: number;
    templates: number;
    memberships: number;
    characters: number;
    country: string | null;
    sharedIp: boolean;
    plan: AdminUserPlan;
};

export type AdminUsersPage = {
    rows: AdminUserRow[];
    next: string | null;
    authMetaAvailable: boolean;
};

export type AdminUserDetail = {
    user: AdminUserRow & { locale: string | null; timeZone: string | null };
    owned: {
        id: string;
        name: string;
        kind: string;
        system: string | null;
        players: number;
        createdAt: string;
        updatedAt: string;
    }[];
    joined: {
        id: string;
        name: string;
        dm: { id: string; displayName: string };
    }[];
    templates: {
        id: string;
        name: string;
        versions: number;
        clones: number;
        blocksDeletion: boolean;
    }[];
    activityDays: string[];
    access: {
        ip: string;
        country: string | null;
        device: string | null;
        firstSeen: string;
        lastSeen: string;
        days: number;
        otherAccounts: { id: string; displayName: string; email: string }[];
    }[];
    actions: {
        at: string;
        action: string;
        adminUserId: string;
        meta: unknown;
    }[];
};

export type AdminCampaignSummary = {
    id: string;
    name: string;
    kind: string;
    status: string;
    system: string | null;
    createdAt: string;
    updatedAt: string;
    owner: { id: string; displayName: string; email: string };
    members: { id: string; displayName: string; role: string }[];
    counts: {
        characters: number;
        battles: number;
        maps: number;
        scenarioPages: number;
        units: number;
        spells: number;
    };
    storageBytes: number | null;
    template: { versions: number; clones: number } | null;
};

export type AdminSecurity = {
    days: number;
    dataSince: string | null;
    hashConfigured: boolean;
    groups: {
        ip: string;
        country: string | null;
        sharedDays: number;
        crowd: boolean;
        accounts: {
            userId: string;
            device: string | null;
            days: number;
            displayName: string;
            email: string;
        }[];
    }[];
    reRegistrations: {
        userId: string;
        displayName: string;
        email: string;
        createdAt: string;
        deletedAt: string;
    }[];
    actions: {
        at: string;
        action: string;
        adminUserId: string;
        targetUserId: string;
        meta: unknown;
    }[];
};
