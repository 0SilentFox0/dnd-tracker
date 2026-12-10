import type { ZodType } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import type { AnyContentResource } from '@/lib/server/content/define-resource';
import { ContentError } from '@/lib/server/content/errors';
import {
    effectKind,
    pascal,
    toJsonSchemas,
} from '@/lib/server/content/json-schema';
import { CONTENT_RESOURCES } from '@/lib/server/content/resources';
import type { SchemaTarget } from '@/lib/server/content/schema-targets';
import { systemContent } from '@/lib/server/systems/registry';
import { NonRandomEffectSchema } from '@/lib/utils/abilities/schema/effects';

export const EFFECT_KINDS: readonly string[] = (
    NonRandomEffectSchema.options as readonly ZodType[]
).map(effectKind);

type Schema = Record<string, unknown>;

const effectStub = `One of the effect kinds: ${EFFECT_KINDS.join(', ')}. Kind schema: content_schema(kind: "abilities", effectKind: "<kind>")`;

const EFFECT_STOPS: Readonly<Record<string, string>> = {
    Effect: effectStub,
    SpellEffect: effectStub,
    NonRandomEffect: effectStub,
    ...Object.fromEntries(
        EFFECT_KINDS.map((k) => [
            `Effect.${k}`,
            `Effect kind "${k}". Schema: content_schema(kind: "abilities", effectKind: "${k}")`,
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

function build(root: string, stops: Readonly<Record<string, string>>): Schema {
    const all = components();

    const defs: Record<string, Schema> = {};

    const queue = collectRefs(all[root], []);

    for (let id = queue.pop(); id !== undefined; id = queue.pop()) {
        if (id in defs) continue;

        if (id in stops) {
            defs[id] = { description: stops[id] };
            continue;
        }

        defs[id] = all[id];
        queue.push(...collectRefs(all[id], []));
    }

    return { ...all[root], $defs: defs };
}

const memo = new Map<string, Schema>();

function compute(input: {
    kind: SchemaTarget;
    op?: 'create' | 'update';
    effectKind?: string;
    def?: string;
}): Schema {
    const { kind } = input;

    if (input.def !== undefined) {
        if (input.effectKind !== undefined)
            throw new ContentError(API_ERRORS.INVALID_BODY, 400);

        if (!STUB_DEFS.includes(input.def)) {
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

        return build(`Effect.${input.effectKind}`, STUB_STOPS);
    }

    if (kind === 'rules') return build('RulesetPatch', STOPS);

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
    def?: string;
}): Schema {
    const key = `${input.kind}|${input.op ?? ''}|${input.effectKind ?? ''}|${input.def ?? ''}`;

    let hit = memo.get(key);

    if (!hit) {
        hit = compute(input);
        memo.set(key, hit);
    }

    return hit;
}
