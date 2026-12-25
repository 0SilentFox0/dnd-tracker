import { Prisma } from '@prisma/client';

import type { CampaignLayer } from '@/lib/db/layer/cache';
import { type LayerConfig, layeredModels } from '@/lib/db/layer/config';
import type { Plan } from '@/lib/db/layer/relations';
import {
    type Ctx,
    expose,
    overlayCachingAllowed,
    type Row,
} from '@/lib/db/layer/shared';

type Side = 'local' | 'base';

interface Column {
    name: string;
    column: string;
    type: string;
}

interface Table {
    local: string;
    base: string;
    columns: Map<string, Column>;
}

const tables = new Map<string, Table>();

const modelOf = (name: string) => {
    const model = Prisma.dmmf.datamodel.models.find((m) => m.name === name);

    if (!model) throw new Error(`No model "${name}"`);

    return model;
};

function tableOf({ model }: LayerConfig): Table {
    const known = tables.get(model);

    if (known) return known;

    const local = modelOf(model);

    const base = modelOf(`${model}Base`);

    const table = {
        local: local.dbName ?? local.name,
        base: base.dbName ?? base.name,
        columns: new Map(
            local.fields
                .filter((f) => f.kind === 'scalar' && !f.isList)
                .map((f) => [
                    f.name,
                    { name: f.name, column: f.dbName ?? f.name, type: f.type },
                ])
        ),
    };

    tables.set(model, table);

    return table;
}

/** Names come from the schema only, never from a request. */
const ident = (name: string, alias?: string) =>
    Prisma.raw(`${alias ? `${alias}.` : ''}"${name}"`);

const ALWAYS = Prisma.sql`TRUE`;

const NEVER = Prisma.sql`FALSE`;

const JS_TYPES: Record<string, string> = {
    String: 'string',
    Int: 'number',
    Boolean: 'boolean',
};

function conditionSql(
    { column, type }: Column,
    value: unknown,
    alias: string
): Prisma.Sql | null {
    const target = ident(column, alias);

    if (value === null) return Prisma.sql`${target} IS NULL`;

    const fits = (v: unknown) => typeof v === JS_TYPES[type];

    if (fits(value)) return Prisma.sql`${target} = ${value}`;

    if (typeof value !== 'object') return null;

    const entries = Object.entries(value).filter(([, v]) => v !== undefined);

    if (entries.length !== 1) return null;

    const [[operator, operand]] = entries;

    if (operator === 'equals' && fits(operand))
        return Prisma.sql`${target} = ${operand}`;

    if (operator === 'in' && Array.isArray(operand) && operand.every(fits))
        return operand.length ? Prisma.sql`${target} = ANY(${operand})` : NEVER;

    if (operator === 'array_contains' && type === 'Json')
        return Prisma.sql`(${target} @> ${JSON.stringify(operand)}::jsonb AND jsonb_typeof(${target}) = 'array')`;

    return null;
}

/** null = a filter this file does not know; the caller then reads the slow way. */
function whereSql(
    table: Table,
    where: Row,
    side: Side,
    alias: string
): Prisma.Sql | null {
    const parts: Prisma.Sql[] = [];

    for (const [key, value] of Object.entries(where)) {
        if (value === undefined) continue;

        if (key === 'AND' || key === 'OR') {
            const branches = (Array.isArray(value) ? value : [value]).map(
                (part: Row) => whereSql(table, part, side, alias)
            );

            if (!branches.every((b) => b !== null)) return null;

            if (branches.length)
                parts.push(Prisma.sql`(${Prisma.join(branches, ` ${key} `)})`);
            else if (key === 'OR') parts.push(NEVER);

            continue;
        }

        const column = table.columns.get(key);

        const own = column && conditionSql(column, value, alias);

        if (!own) return null;

        const source = table.columns.get('sourceId');

        // the public id of an override is the id of the base row it stands for
        const byBase =
            key === 'id' && side === 'local' && source
                ? conditionSql(source, value, alias)
                : null;

        parts.push(byBase ? Prisma.sql`(${own} OR ${byBase})` : own);
    }

    return parts.length ? Prisma.sql`(${Prisma.join(parts, ' AND ')})` : ALWAYS;
}

/** Some rows, or a few plain columns of all; a whole library is better served by the cached base rows. */
const isNarrow = (where: Row, { select }: Row, columns: Column[]): boolean =>
    Object.values(where).some((v) => v !== undefined) ||
    (!!select && columns.every(({ type }) => type !== 'Json'));

function columnsOf(table: Table, { select, omit }: Row): Column[] | null {
    if (select) {
        const names = Object.keys(select).filter((k) => select[k]);

        const columns = names.map((name) => table.columns.get(name));

        return columns.every((c) => c !== undefined) ? columns : null;
    }

    return [...table.columns.values()].filter(
        ({ name }) => name === 'id' || name === 'sourceId' || !omit?.[name]
    );
}

const hiddenSql = (campaignId: string, table: string, id: Prisma.Sql) =>
    Prisma.sql`EXISTS (SELECT 1 FROM campaign_content_hides h WHERE h."campaignId" = ${campaignId} AND h."table" = ${table} AND h.id = ${id})`;

/** A column of a base row in the shape of a stored one; a reference to a row the DM hid reads as null. */
function baseColumnSql(
    config: LayerConfig,
    { name, column }: Column,
    campaignId: string
): Prisma.Sql {
    if (name === 'campaignId') return Prisma.sql`${campaignId}::text`;

    if (name === 'sourceId') return Prisma.sql`b.id`;

    if (!config.baseFields.has(name)) return Prisma.sql`NULL`;

    const relation = Object.values(config.relations).find(
        ({ kind, fk }) => kind === 'one' && fk === name
    );

    const value = ident(column, 'b');

    if (!relation) return value;

    const { hideTable } = layeredModels()[relation.target];

    return Prisma.sql`CASE WHEN ${hiddenSql(campaignId, hideTable, value)} THEN NULL ELSE ${value} END`;
}

const LOCAL_SHAPE = new Set(['campaignId', 'sourceId', 'sourceHash']);

/**
 * Inside a write or a transaction nothing of the campaign is cached, so own rows, hides, overrides
 * and base rows would be four statements under the lock. A narrow read gets them in one.
 * null = read the usual way.
 */
export async function readNarrow(
    ctx: Ctx,
    config: LayerConfig,
    { localArgs, foreign }: Pick<Plan, 'localArgs' | 'foreign'>,
    campaignId: string,
    rest: Row,
    layer: CampaignLayer
): Promise<{ locals: Row[]; bases: Row[] } | null> {
    if (overlayCachingAllowed()) return null;

    const table = tableOf(config);

    const columns = columnsOf(table, localArgs);

    const localRows = whereSql(table, rest, 'local', 'l');

    const baseRows = whereSql(table, rest, 'base', 'b');

    if (
        foreign.length ||
        localArgs.include ||
        !columns ||
        !isNarrow(rest, localArgs, columns) ||
        !localRows ||
        !baseRows
    )
        return null;

    const list = (sql: (column: Column) => Prisma.Sql) =>
        Prisma.join(
            columns.map((c) => Prisma.sql`${sql(c)} AS ${ident(c.name)}`)
        );

    const rows: Row[] = await ctx.raw.$queryRaw(Prisma.sql`
        SELECT ${list(({ column }) => ident(column, 'l'))}, FALSE AS "isBase"
        FROM ${ident(table.local)} l
        WHERE l."campaignId" = ${campaignId} AND ${localRows}
        UNION ALL
        SELECT ${list((c) => baseColumnSql(config, c, campaignId))}, TRUE
        FROM ${ident(table.base)} b
        WHERE b."sourceCampaignId" = ${layer.sourceId}
            AND b."validFrom" <= ${layer.version}
            AND (b."validTo" IS NULL OR b."validTo" > ${layer.version})
            AND ${baseRows}
            AND NOT ${hiddenSql(campaignId, config.hideTable, Prisma.sql`b.id`)}
            AND NOT EXISTS (
                SELECT 1 FROM ${ident(table.local)} o
                WHERE o."campaignId" = ${campaignId}
                    AND (o."sourceId" = b.id OR o.id = b.id)
            )`);

    const localOnly = columns
        .map(({ name }) => name)
        .filter(
            (name) => !config.baseFields.has(name) && !LOCAL_SHAPE.has(name)
        );

    const locals: Row[] = [];

    const bases: Row[] = [];

    for (const { isBase, ...row } of rows) {
        if (!isBase) {
            locals.push(expose(row));
            continue;
        }

        for (const name of localOnly) delete row[name];

        bases.push(row);
    }

    return { locals, bases };
}
