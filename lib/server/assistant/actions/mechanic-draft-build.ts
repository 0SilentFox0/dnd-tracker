import { z } from 'zod';

import 'server-only';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { prisma } from '@/lib/db';
import { ContentError } from '@/lib/server/content/errors';
import { requestDigest } from '@/lib/utils/battle/store/stable-json';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { customConditionsOf } from '@/lib/utils/rules/custom-conditions';
import {
    type CustomMechanic,
    MAX_MECHANICS,
    ownMechanics,
    withFreshId,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { scaleIdsOf } from '@/lib/utils/rules/scales/conflicts';
import {
    MAX_SCALES,
    ownScales,
    type Scale,
} from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { compositionProblems, tooDeep } from '@/lib/utils/rules/share/check';
import { PACK_LIMITS } from '@/lib/utils/rules/share/limits';
import { readEntry } from '@/lib/utils/rules/share/pack';
import type { PackKind } from '@/types/rules-share';

const ERROR_LIMIT = 20;

const ERROR_CHARS = 200;

const DRAFT_KEYS = 40;

export const proposeMechanicSchema = z.strictObject({
    summary: z.string().trim().min(1).max(200),
    mechanic: z.strictObject({
        name: z.string().trim().min(1).max(60),
        appliesTo: z.enum(['all', 'heroes', 'units']),
        ability: boundedRecord(z.unknown(), DRAFT_KEYS),
    }),
    scale: boundedRecord(z.unknown(), DRAFT_KEYS).optional(),
});

export type ProposeMechanicInput = z.output<typeof proposeMechanicSchema>;

export interface MechanicDraft {
    mechanic: CustomMechanic;
    scale?: Scale;
}

const clip = (text: string) => text.slice(0, ERROR_CHARS);

const issue = (path: string, message: string) => ({
    code: 'custom',
    path: path.split('.'),
    message: clip(message),
});

const fail = (
    error: string,
    names?: string[],
    issues?: ReturnType<typeof issue>[]
) => {
    const shown = names?.slice(0, ERROR_LIMIT);

    return new ContentError(
        error,
        422,
        issues?.slice(0, ERROR_LIMIT),
        shown && { names: clip(shown.join(', ')) }
    );
};

function readPart(kind: 'mechanic', raw: unknown, at: string): CustomMechanic;
function readPart(kind: 'scale', raw: unknown, at: string): Scale;
function readPart(kind: PackKind, raw: unknown, at: string) {
    const read = readEntry(kind, raw);

    if (!read.ok) {
        const { problem } = read;

        if (problem.code === 'newer') throw fail(API_ERRORS.MECHANIC_DRAFT_NEWER);

        throw fail(
            API_ERRORS.MECHANIC_DRAFT_INVALID,
            undefined,
            problem.code === 'invalid'
                ? problem.issues?.map((i) =>
                      issue(`${at}.${i.path}`, i.message)
                  )
                : [issue(at, problem.code)]
        );
    }

    if (read.unknown.length > 0) {
        const paths = read.unknown.map((path) => `${at}.${path}`);

        throw fail(
            API_ERRORS.MECHANIC_DRAFT_UNKNOWN_FIELD,
            paths,
            paths.map((path) => issue(path, 'unknown field'))
        );
    }

    return read.value;
}

function readScale(raw: Record<string, unknown>, rules: Ruleset): Scale {
    // `ready` marks a catalog scale, which only the program adds
    if (raw.ready !== undefined)
        throw fail(API_ERRORS.MECHANIC_DRAFT_UNKNOWN_FIELD, ['scale.ready']);

    const scale = readPart('scale', { ...raw, enabled: false }, 'scale');

    if (rules.scales.list.some((s) => s.id === scale.id))
        throw fail(API_ERRORS.MECHANIC_DRAFT_INVALID, undefined, [
            issue('scale.id', 'a scale of the campaign already has this id'),
        ]);

    if (ownScales(rules.scales.list).length >= MAX_SCALES)
        throw fail(API_ERRORS.MECHANIC_DRAFT_LIMIT);

    return scale;
}

function readMechanic(
    { name, appliesTo, ability }: ProposeMechanicInput['mechanic'],
    rules: Ruleset
): CustomMechanic {
    // stable, so that the confirmation builds the very mechanic the DM read
    const id = `ai-${requestDigest({ name, appliesTo, ability }).slice(0, 12)}`;

    const parsed = readPart(
        'mechanic',
        {
            id,
            name,
            appliesTo,
            enabled: false,
            ability: { ...ability, id, name },
        },
        'mechanic'
    );

    return withFreshId(
        parsed,
        new Set(rules.customMechanics.list.map((m) => m.id))
    );
}

/** `at` is the path of the effects in the proposal */
function assertFitsRules(
    ability: CustomMechanic['ability'],
    rules: Ruleset,
    at: string
): void {
    const { problems, warnings } = compositionProblems(
        { ability } as CustomMechanic,
        rules
    );

    const refuse = (error: string, names: string[]) =>
        fail(error, names, [issue(at, names.join(', '))]);

    for (const problem of problems)
        if ('names' in problem)
            throw refuse(
                problem.code === 'effectOutside'
                    ? API_ERRORS.MECHANIC_DRAFT_EFFECT
                    : API_ERRORS.MECHANIC_DRAFT_CONDITION,
                problem.names
            );

    const custom = new Set<string>(
        customConditionsOf(rules).map((c) => c.key)
    );

    const missing = [
        ...new Set(JSON.stringify(ability).match(/custom:[\w-]+/g)),
    ].filter((key) => !custom.has(key));

    if (missing.length > 0)
        throw refuse(API_ERRORS.MECHANIC_DRAFT_CONDITION, missing);

    for (const warning of warnings)
        if (warning.code === 'unknownVariables')
            throw refuse(API_ERRORS.MECHANIC_DRAFT_VARIABLE, warning.names);
}

function assertScaleFits(scale: Scale, rules: Ruleset): void {
    scale.thresholds.forEach(({ effects }, i) =>
        assertFitsRules(
            { effects } as CustomMechanic['ability'],
            rules,
            `scale.thresholds.${i}.effects`
        )
    );
}

const REF_KEYS = { unitId: 'units', spellId: 'spells', spellIds: 'spells' };

function refsOf(
    node: unknown,
    found = { units: new Set<string>(), spells: new Set<string>() }
) {
    if (Array.isArray(node)) for (const item of node) refsOf(item, found);
    else if (isRecord(node))
        for (const [key, value] of Object.entries(node)) {
            const kind = REF_KEYS[key as keyof typeof REF_KEYS] as
                | keyof typeof found
                | undefined;

            if (kind)
                for (const id of [value].flat())
                    if (typeof id === 'string') found[kind].add(id);

            refsOf(value, found);
        }

    return found;
}

async function assertOwnRefs(campaignId: string, node: unknown): Promise<void> {
    const { units, spells } = refsOf(node);

    const query = (ids: Set<string>) => ({
        where: { campaignId, id: { in: [...ids] } },
        select: { id: true },
    });

    const [ownUnits, ownSpells] = await Promise.all([
        units.size ? prisma.unit.findMany(query(units)) : [],
        spells.size ? prisma.spell.findMany(query(spells)) : [],
    ]);

    const own = new Set([...ownUnits, ...ownSpells].map((r) => r.id));

    const foreign = [...units, ...spells].filter((id) => !own.has(id));

    if (foreign.length > 0)
        throw fail(API_ERRORS.MECHANIC_DRAFT_FOREIGN_REF, foreign);
}

/** The mechanic and the scale a proposal adds, checked against the campaign; throws 422 */
export async function draftMechanic(
    campaignId: string,
    rules: Ruleset,
    input: ProposeMechanicInput
): Promise<MechanicDraft> {
    if (tooDeep(input, PACK_LIMITS.depth))
        throw fail(API_ERRORS.MECHANIC_DRAFT_INVALID);

    const scale = input.scale && readScale(input.scale, rules);

    const mechanic = readMechanic(input.mechanic, rules);

    assertFitsRules(mechanic.ability, rules, 'mechanic.ability');

    if (scale) assertScaleFits(scale, rules);

    if (ownMechanics(rules.customMechanics.list).length >= MAX_MECHANICS)
        throw fail(API_ERRORS.MECHANIC_DRAFT_LIMIT);

    const uses = [mechanic.ability, scale?.thresholds ?? []];

    const known = new Set([...rules.scales.list, scale].map((s) => s?.id));

    const absent = [...scaleIdsOf(uses)].filter((id) => !known.has(id));

    if (absent.length > 0)
        throw fail(API_ERRORS.MECHANIC_DRAFT_SCALE_MISSING, absent);

    await assertOwnRefs(campaignId, uses);

    return { mechanic, ...(scale && { scale }) };
}
