import { Prisma } from '@prisma/client';
import type { z } from 'zod';

import 'server-only';
import type { PaidPlanId } from '@/lib/constants/platform/plans';
import { DAY_MS } from '@/lib/constants/platform/time';
import { prisma } from '@/lib/db';
import type { adminUsersQuerySchema } from '@/lib/schemas/account/admin';
import {
    hasAuthSchema,
    readAuthMeta,
    readBannedIds,
} from '@/lib/server/admin/auth-meta';
import { isAdmin } from '@/lib/utils/api/access/admin-access';
import { effectivePlan, isGrantActive } from '@/lib/utils/billing/plan';
import type { AdminUserPlan, AdminUserRow, AdminUsersPage } from '@/types/platform/admin';

type Query = z.input<typeof adminUsersQuerySchema>;

type Raw = {
    id: string;
    email: string;
    displayName: string;
    avatar: string | null;
    createdAt: Date;
    lastActiveAt: Date | null;
    campaignsDm: number;
    templates: number;
    memberships: number;
    characters: number;
    country: string | null;
    sharedIp: boolean;
    grantPlan: string | null;
    grantExpiresAt: Date | null;
    grantNote: string | null;
    subs: {
        plan: string;
        status: string;
        interval: string;
        currentPeriodStart: string | null;
        currentPeriodEnd: string;
    }[];
};

const PAGE_SIZE = 50;

const SORTS = {
    created: { column: 'createdAt', cast: 'timestamp', nullable: false },
    active: { column: 'lastActiveAt', cast: 'date', nullable: true },
    campaigns: { column: 'campaignsDm', cast: 'int', nullable: false },
} as const;

type Cursor = { v: string | number | null; id: string };

const encodeCursor = (c: Cursor) =>
    Buffer.from(JSON.stringify(c)).toString('base64url');

const decodeCursor = (raw: string | undefined): Cursor | null => {
    if (!raw) return null;

    try {
        const c = JSON.parse(Buffer.from(raw, 'base64url').toString());

        return typeof c?.id === 'string' &&
            (c.v === null || ['string', 'number'].includes(typeof c.v))
            ? c
            : null;
    } catch {
        return null;
    }
};

const sortValue = (
    sort: keyof typeof SORTS,
    r: Raw
): string | number | null => {
    if (sort === 'campaigns') return r.campaignsDm;

    const d = sort === 'created' ? r.createdAt : r.lastActiveAt;

    return d ? d.toISOString() : null;
};

const filterSql = async (filter: string): Promise<Prisma.Sql | null> => {
    switch (filter) {
        case 'banned': {
            const ids = await readBannedIds();

            return ids.length ? Prisma.sql`x.id = any(${ids}::text[])` : null;
        }
        case 'sharedIp':
            return Prisma.sql`x."sharedIp"`;
        case 'inactive':
            return Prisma.sql`(x."lastActiveAt" is null
                or x."lastActiveAt" < ${new Date(Date.now() - 30 * DAY_MS)}::date)`;
        case 'noCampaigns':
            return Prisma.sql`x."campaignsDm" = 0 and x.memberships = 0`;
        case 'aiKey':
            return Prisma.sql`exists (select 1 from ai_credentials ac where ac."userId" = x.id)`;
        default:
            return Prisma.sql`true`;
    }
};

const cursorSql = (sort: keyof typeof SORTS, c: Cursor): Prisma.Sql => {
    const { column, cast, nullable } = SORTS[sort];

    const col = Prisma.raw(`x."${column}"`);

    if (c.v === null) return Prisma.sql`(${col} is null and x.id < ${c.id})`;

    const v = Prisma.sql`${c.v}::${Prisma.raw(cast)}`;

    return Prisma.sql`(${col} < ${v} or (${col} = ${v} and x.id < ${c.id})${
        nullable ? Prisma.sql` or ${col} is null` : Prisma.empty
    })`;
};

const fetchRows = (where: Prisma.Sql, order: Prisma.Sql, limit: number) => {
    return prisma.$queryRaw<Raw[]>`
        with camp as (
            select "dmUserId" as uid,
                count(*) filter (where kind = 'campaign')::int as "campaignsDm",
                count(*) filter (where kind = 'template')::int as templates
            from campaigns group by 1
        ), mem as (
            select "userId" as uid, count(*)::int as memberships
            from campaign_members group by 1
        ), chars as (
            select "controlledBy" as uid, count(*)::int as characters
            from characters group by 1
        ), act as (
            select "userId" as uid, max(day) as day
            from user_activity_days group by 1
        )
        select x.* from (
            select u.id, u.email, u."displayName", u.avatar, u."createdAt",
                act.day as "lastActiveAt",
                coalesce(camp."campaignsDm", 0) as "campaignsDm",
                coalesce(camp.templates, 0) as templates,
                coalesce(mem.memberships, 0) as memberships,
                coalesce(chars.characters, 0) as characters,
                (select a.country from user_access a where a."userId" = u.id
                    order by a."lastSeen" desc limit 1) as country,
                exists (
                    select 1 from user_access a
                    where a."userId" = u.id and exists (
                        select 1 from user_access a2
                        where a2.ip = a.ip and a2."userId" <> u.id
                            and a2."lastSeen" > now() - interval '30 days')
                ) as "sharedIp",
                pg.plan as "grantPlan",
                pg."expiresAt" as "grantExpiresAt",
                pg.note as "grantNote",
                (select coalesce(json_agg(json_build_object(
                    'plan', s.plan, 'status', s.status, 'interval', s.interval,
                    'currentPeriodStart', s."currentPeriodStart",
                    'currentPeriodEnd', s."currentPeriodEnd")), '[]'::json)
                    from subscriptions s where s."userId" = u.id) as subs
            from users u
            left join plan_grants pg on pg."userId" = u.id
            left join camp on camp.uid = u.id
            left join mem on mem.uid = u.id
            left join chars on chars.uid = u.id
            left join act on act.uid = u.id
        ) x
        where ${where}
        order by ${order}
        limit ${limit}`;
};

const planOf = (r: Raw, now: Date): AdminUserPlan => {
    const grant =
        r.grantPlan !== null
            ? { plan: r.grantPlan, expiresAt: r.grantExpiresAt }
            : null;

    const active = grant && isGrantActive(grant, now) ? grant : null;

    const grantView = active
        ? {
              plan: active.plan as PaidPlanId,
              expiresAt: active.expiresAt?.toISOString() ?? null,
              note: r.grantNote,
          }
        : null;

    if (isAdmin(r)) return { plan: 'legend', source: 'admin', grant: grantView };

    const subscriptions = r.subs.map((s) => ({
        ...s,
        currentPeriodStart: s.currentPeriodStart ? new Date(s.currentPeriodStart) : null,
        currentPeriodEnd: new Date(s.currentPeriodEnd),
    }));

    return { ...effectivePlan(subscriptions, grant, now), grant: grantView };
};

const toRows = async (raw: Raw[]): Promise<AdminUserRow[]> => {
    const meta = await readAuthMeta(raw.map((r) => r.id));

    const now = new Date();

    return raw.map((r) => ({
        id: r.id,
        email: r.email,
        displayName: r.displayName,
        avatar: r.avatar,
        createdAt: r.createdAt.toISOString(),
        lastActiveAt: r.lastActiveAt
            ? r.lastActiveAt.toISOString().slice(0, 10)
            : null,
        lastSignInAt: meta.get(r.id)?.lastSignInAt ?? null,
        bannedUntil: meta.get(r.id)?.bannedUntil ?? null,
        campaignsDm: r.campaignsDm,
        templates: r.templates,
        memberships: r.memberships,
        characters: r.characters,
        country: r.country,
        sharedIp: r.sharedIp,
        plan: planOf(r, now),
    }));
};

export async function listAdminUsers(query: Query): Promise<AdminUsersPage> {
    const sort = query.sort ?? 'created';

    const authMetaAvailable = await hasAuthSchema();

    const filter = await filterSql(query.filter ?? 'all');

    if (!filter) return { rows: [], next: null, authMetaAvailable };

    const q = query.q?.trim();

    const like = q ? `%${q.replace(/[\\%_]/g, '\\$&')}%` : '';

    const search = q
        ? Prisma.sql`and (x.email ilike ${like} or x."displayName" ilike ${like} or x.id = ${q})`
        : Prisma.empty;

    const cursor = decodeCursor(query.cursor);

    const after = cursor
        ? Prisma.sql`and ${cursorSql(sort, cursor)}`
        : Prisma.empty;

    const { column, nullable } = SORTS[sort];

    const order = Prisma.raw(
        `x."${column}" desc${nullable ? ' nulls last' : ''}, x.id desc`
    );

    const raw = await fetchRows(
        Prisma.sql`${filter} ${search} ${after}`,
        order,
        PAGE_SIZE + 1
    );

    const page = raw.slice(0, PAGE_SIZE);

    const last = page[page.length - 1];

    const next =
        raw.length > PAGE_SIZE && last
            ? encodeCursor({ v: sortValue(sort, last), id: last.id })
            : null;

    const rows = await toRows(page);

    return { rows, next, authMetaAvailable };
}

export async function getAdminUserRow(
    id: string
): Promise<AdminUserRow | null> {
    const raw = await fetchRows(Prisma.sql`x.id = ${id}`, Prisma.sql`x.id`, 1);

    return (await toRows(raw))[0] ?? null;
}
