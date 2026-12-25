import { Prisma } from '@prisma/client';

import 'server-only';

type Db = Pick<Prisma.TransactionClient, '$queryRaw'>;

export const UPDATED_AT_TABLES = {
    Campaign: 'campaigns',
    Character: 'characters',
    CharacterInventory: 'character_inventories',
    CharacterSkills: 'character_skills',
    Race: 'races',
    GameClass: 'classes',
    Feat: 'feats',
    Background: 'backgrounds',
    MainSkill: 'main_skills',
    ScenarioPage: 'scenario_pages',
    SlideDeck: 'slide_decks',
    CampaignShow: 'campaign_shows',
} as const;

export const FULL_ROW_TABLES = [
    'units',
    'spells',
    'spell_groups',
    'artifacts',
    'artifact_sets',
    'skills',
    'skill_trees',
    'campaign_tracks',
] as const;

// not every table has a "name": a track has a title, a tree goes by its race
const ROW_NAME = Prisma.sql`lower(COALESCE(to_jsonb(t)->>'name', to_jsonb(t)->>'title', to_jsonb(t)->>'race'))`;

export type StampModel = keyof typeof UPDATED_AT_TABLES;
export type FullRowTable = (typeof FULL_ROW_TABLES)[number];
export type Stamp = {
    id: string;
    updatedAt: Date;
    scenarioPageId?: string | null;
    version?: number;
};

const lowerFirst = (value: string) => value[0].toLowerCase() + value.slice(1);

/** bindDeckRecord preserves SlideDeck.updatedAt, so its binding is part of the stamp. */
export async function stampDigest(
    db: object,
    model: StampModel,
    where: object,
    extra: Record<string, true> = {}
): Promise<Stamp[]> {
    const select = {
        id: true,
        updatedAt: true,
        ...(model === 'SlideDeck' && { scenarioPageId: true }),
        ...extra,
    };

    const delegate = (
        db as Record<string, { findMany: (args: unknown) => Promise<Stamp[]> }>
    )[lowerFirst(model)];

    return delegate.findMany({ where, select, orderBy: { id: 'asc' } });
}

/** Full-row hash computed in Postgres: same semantics as hashing every row, ~32 bytes of egress. `named` keeps the rows whose id or lower-case name is listed. */
export async function fullRowDigest(
    db: Db,
    table: FullRowTable,
    campaignId: string,
    named?: { ids: string[]; names: string[] }
): Promise<string> {
    if (!(FULL_ROW_TABLES as readonly string[]).includes(table))
        throw new Error('DIGEST_TABLE_NOT_ALLOWED');

    const filter = named
        ? Prisma.sql`AND (t.id = ANY(${named.ids}) OR ${ROW_NAME} = ANY(${named.names}))`
        : Prisma.empty;

    const rows = await db.$queryRaw<Array<{ digest: string | null }>>(
        Prisma.sql`SELECT md5(string_agg(md5(t::text), '' ORDER BY t.id)) AS digest FROM ${Prisma.raw(`"${table}"`)} t WHERE t."campaignId" = ${campaignId} ${filter}`
    );

    return rows[0]?.digest ?? '';
}
