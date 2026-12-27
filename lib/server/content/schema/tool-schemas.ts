import type { ZodType } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { ContentError } from '@/lib/server/content/errors';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import { AI_HIDDEN_RULE_SECTIONS } from '@/lib/server/content/schema/ai-rule-sections';
import {
    effectKind,
    pascal,
    toJsonSchemas,
} from '@/lib/server/content/schema/json-schema';
import type { SchemaTarget } from '@/lib/server/content/schema/schema-targets';
import { systemContent } from '@/lib/server/systems/registry';
import { NonRandomEffectSchema } from '@/lib/utils/abilities/schema/effects/effects';

export const EFFECT_KINDS: readonly string[] = (
    NonRandomEffectSchema.options as readonly ZodType[]
).map(effectKind);

type Schema = Record<string, unknown>;

const FLAG_KIND = 'flag';

const effectStub = `One of the effect kinds: ${EFFECT_KINDS.join(', ')}. Kind schema: content_schema(kind: "abilities", effectKind: "<kind>")`;

const EFFECT_STOPS: Readonly<Record<string, string>> = {
    Effect: effectStub,
    SpellEffect: effectStub,
    NonRandomEffect: effectStub,
    ...Object.fromEntries(
        EFFECT_KINDS.map((k) => [
            `Effect.${k}`,
            `Effect kind "${k}". Schema: content_schema(kind: "abilities", effectKind: "${k}"${k === FLAG_KIND ? ', flag: "<flag>"' : ''})`,
        ])
    ),
};

export const STUB_DEFS: readonly string[] = [
    'SpellTargeting',
    'Condition',
    'Trigger',
    'ZoneTrigger',
    'SpellTargetFilter',
];

const STUB_KIND: Readonly<Record<string, string>> = {
    Condition: 'abilities',
    Trigger: 'abilities',
};

const STUB_STOPS: Readonly<Record<string, string>> = Object.fromEntries(
    STUB_DEFS.map((d) => [
        d,
        `Schema: content_schema(kind: "${STUB_KIND[d] ?? 'spells'}", def: "${d}")`,
    ])
);

const ABILITY_STOPS: Readonly<Record<string, string>> = {
    ...EFFECT_STOPS,
    ...STUB_STOPS,
};

const STOPS: Readonly<Record<string, string>> = {
    Ability: 'Ability schema: content_schema(kind: "abilities")',
    ...ABILITY_STOPS,
};

const resources = Object.values(CONTENT_RESOURCES) as AnyContentResource[];

let cache: Record<string, Schema> | undefined;

function components() {
    if (cache) return cache;

    const entries: Array<readonly [ZodType, string]> = [];

    for (const r of resources) {
        entries.push(
            [
                r.schemas.apiCreate ?? r.schemas.create,
                `${pascal(r.kind)}Create`,
            ],
            [r.schemas.update, `${pascal(r.kind)}Update`]
        );
    }

    for (const { schema, id } of Object.values(systemContent('schemaTargets')))
        entries.push([schema, id]);

    return (cache ??= toJsonSchemas(entries, { uriPrefix: '#/$defs/' }));
}

const REF_PREFIX = '#/$defs/';

function collectRefs(node: unknown, out: string[]): string[] {
    if (Array.isArray(node)) {
        for (const item of node) collectRefs(item, out);
    } else if (node !== null && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) {
            if (
                key === '$ref' &&
                typeof value === 'string' &&
                value.startsWith(REF_PREFIX)
            )
                out.push(value.slice(REF_PREFIX.length));
            else collectRefs(value, out);
        }
    }

    return out;
}

type FlagMember = {
    properties?: Record<string, Schema>;
    allOf?: Array<{ properties?: Record<string, Schema> }>;
};

export const flagOf = (m: FlagMember): string | undefined =>
    (m.properties?.flag ??
        m.allOf?.find((p) => p.properties?.flag)?.properties?.flag)?.const as
        | string
        | undefined;

let flagCache: Map<string, Schema> | undefined;

function flagMembers(): Map<string, Schema> {
    if (flagCache) return flagCache;

    const members =
        (components()[`Effect.${FLAG_KIND}`] as { oneOf?: FlagMember[] })
            .oneOf ?? [];

    return (flagCache = new Map(
        members.flatMap((m): Array<[string, Schema]> => {
            const id = flagOf(m);

            return id === undefined ? [] : [[id, m as Schema]];
        })
    ));
}

export const flagIds = (): string[] => [...flagMembers().keys()];

function build(
    root: string | Schema,
    stops: Readonly<Record<string, string>>
): Schema {
    const all = components();

    const rootSchema = typeof root === 'string' ? all[root] : root;

    const defs: Record<string, Schema> = {};

    const queue = collectRefs(rootSchema, []);

    for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
        if (id in defs) continue;

        if (id in stops) {
            defs[id] = { description: stops[id] };
            continue;
        }

        defs[id] = all[id];
        queue.push(...collectRefs(all[id], []));
    }

    return { ...rootSchema, $defs: defs };
}

function flagSchema(flag: string | undefined): Schema {
    const ids = flagIds();

    if (flag === undefined) {
        return {
            description: `Effect kind "flag": one subset per flag. Schema: content_schema(kind: "abilities", effectKind: "flag", flag: "<flag>"). Flags: ${ids.join(', ')}`,
        };
    }

    const member = flagMembers().get(flag);

    if (!member) {
        throw new ContentError(
            API_ERRORS.ASSISTANT_FLAG_UNKNOWN,
            400,
            undefined,
            { flag, flags: ids.join(', ') }
        );
    }

    return build(member, STUB_STOPS);
}

// set by the player view only, so the model has no use for it
const withoutServerMarks = (schema: Schema): Schema =>
    JSON.parse(
        JSON.stringify(schema, (key, value: unknown) =>
            key === 'bonusHidden' ? undefined : value
        )
    ) as Schema;

/** Without the sections the assistant cannot write; their defs drop with them */
function rulesSchema(): Schema {
    const patch = components().RulesetPatch as {
        properties: Record<string, Schema>;
    };

    const properties = Object.fromEntries(
        Object.entries(patch.properties).filter(
            ([name]) => !AI_HIDDEN_RULE_SECTIONS.includes(name)
        )
    );

    return withoutServerMarks(
        build(
            {
                ...patch,
                description: `Edited on the rules page only, rules.update refuses them: ${AI_HIDDEN_RULE_SECTIONS.join(', ')}`,
                properties,
            },
            STOPS
        )
    );
}

const memo = new Map<string, Schema>();

function compute(input: {
    kind: SchemaTarget;
    op?: 'create' | 'update';
    effectKind?: string;
    flag?: string;
    def?: string;
}): Schema {
    const { kind } = input;

    if (
        input.flag !== undefined &&
        (kind !== 'abilities' ||
            input.effectKind !== FLAG_KIND ||
            input.def !== undefined)
    )
        throw new ContentError(API_ERRORS.INVALID_BODY, 400);

    if (input.def !== undefined) {
        if (input.effectKind !== undefined)
            throw new ContentError(API_ERRORS.INVALID_BODY, 400);

        if (!STUB_DEFS.includes(input.def) || !(input.def in components())) {
            throw new ContentError(
                API_ERRORS.ASSISTANT_SCHEMA_DEF_UNKNOWN,
                400,
                undefined,
                { def: input.def, defs: STUB_DEFS.join(', ') }
            );
        }

        const { [input.def]: _own, ...stops } = STOPS;

        return build(input.def, stops);
    }

    if (kind === 'abilities') {
        if (input.effectKind === undefined)
            return build('Ability', ABILITY_STOPS);

        if (!EFFECT_KINDS.includes(input.effectKind)) {
            throw new ContentError(
                API_ERRORS.ASSISTANT_EFFECT_KIND_UNKNOWN,
                400,
                undefined,
                { kind: input.effectKind, kinds: EFFECT_KINDS.join(', ') }
            );
        }

        if (input.effectKind === FLAG_KIND) return flagSchema(input.flag);

        return build(`Effect.${input.effectKind}`, STUB_STOPS);
    }

    if (kind === 'rules') return rulesSchema();

    const contributed = systemContent('schemaTargets')[kind];

    if (contributed) return build(contributed.id, STOPS);

    return build(
        `${pascal(kind)}${input.op === 'update' ? 'Update' : 'Create'}`,
        STOPS
    );
}

export function contentSchema(input: {
    kind: SchemaTarget;
    op?: 'create' | 'update';
    effectKind?: string;
    flag?: string;
    def?: string;
}): Schema {
    const key = `${input.kind}|${input.op ?? ''}|${input.effectKind ?? ''}|${input.flag ?? ''}|${input.def ?? ''}`;

    let hit = memo.get(key);

    if (!hit) {
        hit = compute(input);
        memo.set(key, hit);
    }

    return hit;
}
