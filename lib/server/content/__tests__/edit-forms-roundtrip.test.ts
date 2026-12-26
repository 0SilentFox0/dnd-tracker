import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import '@/lib/test/install-systems';

const db = vi.hoisted(() => ({ client: {} as Record<string, unknown> }));

vi.mock('@/lib/db', () => ({
    prisma: new Proxy({}, { get: (_, name: string) => db.client[name] }),
}));
vi.mock('@/lib/server/artifacts/persist-icon', () => ({
    persistIcon: async (_: string, icon: unknown) => icon,
}));

import { FULL_ROWS } from './edit-form-samples';
import { rowStore } from './row-store';

import type { ContentKind } from '@/lib/constants/content/kinds';
import { parseContent } from '@/lib/server/content/errors';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import { readAbilities } from '@/lib/utils/abilities/read';
import type { Actor } from '@/lib/utils/api/access/actor';
import {
    artifactFormValues,
    buildArtifactPayload,
} from '@/lib/utils/artifacts/artifact-form';
import { toArtifactData } from '@/lib/utils/artifacts/to-artifact-data';
import { IMPORT_SPECS } from '@/lib/utils/content/import';
import { buildFeatPayload } from '@/lib/utils/feats/form';
import {
    buildRacePayload,
    getInitialRaceFormData,
} from '@/lib/utils/races/race-form';
import { toRace } from '@/lib/utils/races/to-race';
import { formToPayload, spellToForm } from '@/lib/utils/spells/model/form';
import {
    buildUnitFormData,
    buildUnitUpdatePayload,
} from '@/lib/utils/units/unit-form';
import { buildClassBody } from '@/systems/d20/hooks/classes/useClassForm';
import { initialSkillFormValues } from '@/systems/skilltrees/rules/form/normalize';
import {
    buildMainSkillPayload,
    buildSkillFormPayload,
    mainSkillFormValues,
} from '@/systems/skilltrees/rules/form/payload';
import { careerFormValues } from '@/systems/wfrpcareers/hooks/useCareerForm';

type Row = Record<string, unknown>;

interface EditForm {
    /** What the page hands to the form, from the stored row; the answer of the API when absent */
    load?: (row: never) => unknown;
    open: (item: never) => unknown;
    send: (form: never, item: never) => unknown;
    /** Fields of the update schema the editor does not have: it must not send them */
    unknown?: string[];
    /** The edit that empties a field, and the columns that must end up empty */
    clear?: { form: Row; columns: string[] };
}

const withoutId = ({ id: _, ...rest }: Row) => rest;

const FORMS: Partial<Record<ContentKind, EditForm>> = {
    units: {
        open: buildUnitFormData,
        send: buildUnitUpdatePayload,
        unknown: ['morale'],
        clear: {
            form: { avatar: '', raceId: null },
            columns: ['avatar', 'raceId'],
        },
    },
    spells: {
        open: spellToForm,
        send: formToPayload,
        clear: {
            form: {
                icon: '',
                description: '',
                appearanceDescription: '',
                casting: undefined,
                fixedDice: false,
                damageBonus: undefined,
                lists: [],
                groupId: null,
            },
            columns: [
                'icon',
                'description',
                'appearanceDescription',
                'casting',
                'fixedDice',
                'damageBonus',
                'lists',
                'groupId',
            ],
        },
    },
    artifacts: {
        load: toArtifactData,
        open: artifactFormValues,
        send: (form: never, item: never) =>
            buildArtifactPayload(form, 'edit', artifactFormValues(item)),
        clear: {
            form: { icon: '', description: '', setId: null, systemStats: null },
            columns: ['icon', 'description', 'setId', 'systemStats'],
        },
    },
    races: {
        load: (row: Parameters<typeof toRace>[0]) =>
            toRace(row, { abilities: readAbilities('race', row).abilities }),
        open: getInitialRaceFormData,
        send: buildRacePayload,
        clear: {
            form: { icon: '', color: '', choices: [] },
            columns: ['icon', 'color', 'choices'],
        },
    },
    feats: {
        open: withoutId,
        send: buildFeatPayload,
        clear: {
            form: { icon: '', description: '' },
            columns: ['icon', 'description'],
        },
    },
    classes: {
        open: withoutId,
        send: buildClassBody,
        // kept by the server
        unknown: ['proficiencies.multiclass'],
        clear: {
            form: { icon: '', color: '', spellList: '' },
            columns: ['icon', 'color', 'spellList'],
        },
    },
    backgrounds: { open: withoutId, send: (form: never) => form },
    careers: { open: careerFormValues, send: (form: never) => form },
    skills: {
        open: initialSkillFormValues,
        send: buildSkillFormPayload,
        unknown: ['image', 'appearanceDescription'],
        clear: {
            form: { icon: '', description: '', spellId: null },
            columns: ['icon', 'description', 'spellId'],
        },
    },
    'main-skills': {
        open: mainSkillFormValues,
        send: buildMainSkillPayload,
        clear: { form: { icon: '' }, columns: ['icon'] },
    },
};

const KINDS = Object.keys(FORMS) as ContentKind[];

const formOf = (kind: ContentKind) =>
    FORMS[kind] as unknown as {
        [K in keyof EditForm]: EditForm[K] extends
            | ((...args: never[]) => unknown)
            | undefined
            ? (...args: unknown[]) => Row
            : EditForm[K];
    };

const PACKS = path.join(process.cwd(), 'data/templates');

const json = <T>(value: unknown): T => JSON.parse(JSON.stringify(value));

const read = (pack: string, file: string) =>
    JSON.parse(fs.readFileSync(path.join(PACKS, pack, file), 'utf8'));

const shippedPacks = fs
    .readdirSync(PACKS)
    .filter((pack) => fs.existsSync(path.join(PACKS, pack, 'rules.json')));

const RULES: Record<string, unknown> = {
    ...Object.fromEntries(
        shippedPacks.map((pack) => [pack, read(pack, 'rules.json')])
    ),
    dnd5e: { system: { key: 'dnd5e' } },
    homm: { system: { key: 'homm' } },
    wfrp: { system: { key: 'wfrp' } },
};

const { client, seed } = rowStore((campaignId) => RULES[campaignId]);

db.client = client;

const shipped = shippedPacks.flatMap((pack) =>
    KINDS.filter((kind) =>
        fs.existsSync(path.join(PACKS, pack, `${kind}.json`))
    ).map((kind) => [pack, kind] as const)
);

async function edited(
    kind: ContentKind,
    campaignId: string,
    body: Row,
    edit?: Row
) {
    const actor: Actor = {
        campaignId,
        userId: 'dm',
        isDM: true,
        via: 'session',
        scopes: null,
    };

    const resource = CONTENT_RESOURCES[kind];

    const form = formOf(kind);

    const before = json<Row>(
        await resource.create(
            actor,
            parseContent(resource.schemas.create, body) as never
        )
    );

    const item = json<Row>(
        (form.load ?? resource.toItem ?? ((row: unknown) => row))(
            before as never
        )
    );

    const opened = form.open(item);

    const sent = json<Row>(form.send({ ...opened, ...edit }, item));

    const after = json<Row>(
        await resource.update(
            actor,
            before as never,
            parseContent(resource.schemas.update!, sent) as never
        )
    );

    return { before, after, opened, sent };
}

/** The same value for a reader: an empty column is an empty column */
const settled = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(settled);

    if (!value || typeof value !== 'object')
        return value === false ? null : value;

    return Object.fromEntries(
        Object.entries(value)
            .map(([key, v]) => [key, settled(v)] as const)
            .filter(([, v]) => !isEmpty(v))
    );
};

const isEmpty = (value: unknown) =>
    value === null ||
    value === undefined ||
    value === '' ||
    value === false ||
    (typeof value === 'object' && Object.keys(value).length === 0);

const shapeOf = (schema: z.ZodType): Record<string, z.ZodType> | undefined => {
    if (schema instanceof z.ZodObject)
        return schema.shape as Record<string, z.ZodType>;

    const {
        innerType,
        in: from,
        out,
    } = schema.def as {
        innerType?: z.ZodType;
        in?: z.ZodType;
        out?: z.ZodType;
    };

    if (innerType) return shapeOf(innerType);

    return (from && shapeOf(from)) ?? (out && shapeOf(out));
};

/** `field` and `field.key` for the fields of the update schema and of the objects right in them */
const fieldsOf = (kind: ContentKind) =>
    Object.entries(
        shapeOf(CONTENT_RESOURCES[kind].schemas.update as z.ZodType)!
    ).flatMap(([field, schema]) => [
        [field],
        ...Object.keys(shapeOf(schema) ?? {}).map((key) => [field, key]),
    ]);

const at = (value: unknown, keys: string[]) =>
    keys.reduce<unknown>((v, key) => (v as Row | undefined)?.[key], value);

const filled = (kind: ContentKind, value: unknown) =>
    fieldsOf(kind)
        .filter((keys) => !isEmpty(at(value, keys)))
        .map((keys) => keys.join('.'));

/** Stored fields the editor was not given: it would show, and then save, a default in their place */
const hidden = (
    kind: ContentKind,
    body: Row,
    { opened, sent }: { opened: Row; sent: Row }
) => {
    const known = new Set(filled(kind, { ...opened, ...sent }));

    return filled(kind, body).filter(
        (field) => !known.has(field) && !FORMS[kind]!.unknown?.includes(field)
    );
};

describe('an edit form opened and saved without a change', () => {
    it.each(shipped)('%s: %s stay as they are', async (pack, kind) => {
        const rows: Row[] = read(pack, `${kind}.json`);

        expect(rows.length).toBeGreaterThan(0);

        for (const row of rows) {
            if (typeof row.originFeatId === 'string')
                seed(row.originFeatId, {
                    id: row.originFeatId,
                    type: 'origin',
                });

            const body =
                kind === 'careers' || kind === 'skills'
                    ? IMPORT_SPECS[kind].toBody!(row as never, 'create')
                    : row;

            const result = await edited(kind, pack, body);

            expect(settled(result.after), String(row.slug)).toEqual(
                settled(result.before)
            );
            expect(hidden(kind, body, result), String(row.slug)).toEqual([]);
        }
    });

    it.each(KINDS)(
        '%s: every field the server can write survives',
        async (kind) => {
            const rows = FULL_ROWS[kind]!;

            const sampled = new Set(
                rows.flatMap(({ body }) => filled(kind, body))
            );

            expect(
                fieldsOf(kind)
                    .map((keys) => keys.join('.'))
                    .filter((field) => !sampled.has(field)),
                'fields no sample fills'
            ).toEqual([]);

            for (const { system, body } of rows) {
                if (typeof body.originFeatId === 'string')
                    seed(body.originFeatId, {
                        id: body.originFeatId,
                        type: 'origin',
                    });

                const result = await edited(kind, system, body);

                expect(settled(result.after)).toEqual(settled(result.before));
                expect(hidden(kind, body, result)).toEqual([]);

                for (const field of FORMS[kind]!.unknown ?? [])
                    expect(result.sent).not.toHaveProperty(field);
            }
        }
    );
});

describe('a field emptied in an edit form', () => {
    it.each(KINDS.filter((kind) => FORMS[kind]!.clear))(
        '%s: is stored empty',
        async (kind) => {
            const { form, columns } = FORMS[kind]!.clear!;

            for (const { system, body } of FULL_ROWS[kind]!) {
                const { after } = await edited(kind, system, body, form);

                expect(
                    columns.filter((column) => !isEmpty(after[column]))
                ).toEqual([]);
            }
        }
    );
});
