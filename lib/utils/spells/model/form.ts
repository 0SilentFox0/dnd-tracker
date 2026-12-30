import { readSpellDefinition } from './read';
import type { SpellMagic } from './schema';

import type { ErrorParams } from '@/lib/constants/api-errors';
import { issueParams } from '@/lib/i18n/translate/translate-issue';
import { createSpellSchema } from '@/lib/schemas/content/spells';
import { parseSpellFx } from '@/lib/utils/battle/fx/spell-fx-schema';
import { type EditPatch, editPatch } from '@/lib/utils/content/edit-patch';
import {
    DEFAULT_LIMITS,
    type SystemLimits,
} from '@/lib/utils/rules/systems/limits';
import { limitIssue } from '@/lib/utils/rules/systems/nested-limits';
import type { Spell, SpellFormData } from '@/types/content/spells';

export function defaultSpellForm(): SpellFormData {
    return {
        executionMode: 'manual',
        name: '',
        level: 1,
        groupId: null,
        icon: null,
        description: null,
        appearanceDescription: null,
        cost: 'action',
        dice: 0,
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        spellEffects: [],
        raceModifiers: [],
        stackable: false,
        maxStacks: null,
        concentration: false,
        ritual: false,
        dieSides: null,
        upcastDice: null,
        upcastTargets: null,
        addAbilityMod: false,
        fx: {},
        ingredients: [],
        componentFlags: null,
    };
}

export const DEFAULT_SPELL_MAGIC: SpellMagic = {
    cn: 0,
    kind: 'arcane',
    overcast: null,
};

export function withSpellMagic(
    form: SpellFormData,
    magic: SpellMagic | undefined
): SpellFormData {
    const { magic: _previous, ...rest } = form.casting ?? {};

    const { casting: _casting, ...others } = form;

    const casting = magic ? { ...rest, magic } : rest;

    return Object.keys(casting).length ? { ...others, casting } : others;
}

export const isMagicSpell = (form: SpellFormData): boolean =>
    !!form.casting?.magic &&
    ['auto', 'systemTest'].includes(form.resolution.kind) &&
    form.cost !== 'long';

export function asMagicSpell(form: SpellFormData): SpellFormData {
    if (isMagicSpell(form)) return form;

    const next = form.casting?.magic
        ? form
        : withSpellMagic(form, DEFAULT_SPELL_MAGIC);

    return {
        ...next,
        resolution: { kind: 'auto' },
        ...(next.cost === 'long' && { cost: 'action' as const }),
    };
}

export function spellToForm(spell: Spell): SpellFormData {
    const def = readSpellDefinition({
        id: spell.id,
        dice: spell.dice,
        cost: spell.cost,
        casting: spell.casting,
        targeting: spell.targeting,
        resolution: spell.resolution,
        spellEffects: spell.spellEffects,
        raceModifiers: spell.raceModifiers,
        stackable: spell.stackable,
        maxStacks: spell.maxStacks,
        concentration: spell.concentration,
        ritual: spell.ritual,
        dieSides: spell.dieSides,
        upcastDice: spell.upcastDice,
        upcastTargets: spell.upcastTargets,
        addAbilityMod: spell.addAbilityMod,
        fixedDice: spell.fixedDice,
        damageBonus: spell.damageBonus,
    });

    return {
        executionMode: spell.executionMode,
        name: spell.name,
        level: spell.level,
        groupId: spell.groupId,
        icon: spell.icon,
        description: spell.description,
        appearanceDescription: spell.appearanceDescription ?? null,
        cost: def.cost,
        casting: def.casting,
        dice: def.dice,
        targeting: def.targeting,
        resolution: def.resolution,
        spellEffects: def.effects,
        raceModifiers: def.raceModifiers,
        stackable: def.stackable === true,
        maxStacks: def.maxStacks ?? null,
        concentration: def.concentration === true,
        ritual: def.ritual === true,
        dieSides: def.dieSides ?? null,
        upcastDice: def.upcastDice ?? null,
        upcastTargets: def.upcastTargets ?? null,
        addAbilityMod: def.addAbilityMod === true,
        fixedDice: def.fixedDice,
        damageBonus: def.damageBonus,
        fx: parseSpellFx(spell.fx) ?? {},
        ...(spell.lists?.length && { lists: spell.lists }),
        ...(spell.ingredients?.length && { ingredients: spell.ingredients }),
        ...(spell.componentFlags && { componentFlags: spell.componentFlags }),
        ...(spell.components && { components: spell.components }),
    };
}

const KNOWN_PATHS = new Set([
    'name',
    'level',
    'groupId',
    'icon',
    'description',
    'appearanceDescription',
    'cost',
    'dice',
    'targeting',
    'targeting.range',
    'targeting.size',
    'targeting.maxTargets',
    'targeting.side',
    'targeting.shape',
    'targeting.zone',
    'targeting.zone.rounds',
    'resolution',
    'spellEffects',
    'raceModifiers',
    'stackable',
    'maxStacks',
    'dieSides',
    'upcastDice',
    'upcastTargets',
    'fx',
    'ingredients',
    'componentFlags',
]);

const camelPath = (keys: string[]) =>
    keys.map((k, i) => (i ? k[0].toUpperCase() + k.slice(1) : k)).join('');

function issueFieldKey(path: PropertyKey[]): string {
    const keys = path.filter((p) => typeof p !== 'number').map(String);

    for (let n = keys.length; n > 0; n--) {
        if (KNOWN_PATHS.has(keys.slice(0, n).join('.')))
            return `spellEditor.fields.${camelPath(keys.slice(0, n))}`;
    }

    return 'spellEditor.fields.spell';
}

function payloadInput(form: SpellFormData) {
    const { components: _legacy, ...rest } = form;

    return {
        ...rest,
        ingredients: form.ingredients ?? [],
        componentFlags: form.componentFlags ?? null,
        icon: form.icon || null,
        groupId: form.groupId || null,
        maxStacks: form.stackable ? form.maxStacks : null,
        casting: form.casting ?? null,
        fixedDice: form.fixedDice ?? null,
        damageBonus: form.damageBonus ?? null,
        fx: Object.values(form.fx).some(Boolean) ? form.fx : null,
        addAbilityMod: form.addAbilityMod || null,
        ...(form.lists && { lists: form.lists }),
    };
}

export function formToPayload(form: SpellFormData) {
    return createSpellSchema.parse(payloadInput(form));
}

/** fields the server checks together */
export const SPELL_GROUPS = [
    ['ingredients', 'componentFlags'],
    ['executionMode', 'spellEffects'],
    ['cost', 'casting', 'resolution'],
    ['stackable', 'maxStacks'],
];

/** a manual spell turns automatic only with its full mechanics (`assertManualActivation`) */
const ACTIVATION_FIELDS = [
    'executionMode',
    'cost',
    'dice',
    'targeting',
    'resolution',
    'spellEffects',
];

export const spellGroupsOf = (seed: SpellFormData, next: SpellFormData) =>
    seed.executionMode === 'manual' && next.executionMode === 'native'
        ? [...SPELL_GROUPS, ACTIVATION_FIELDS]
        : SPELL_GROUPS;

/** The body of an edit: what the user changed, in the values the schema would store */
export function spellEditPatch(
    seed: SpellFormData,
    next: SpellFormData,
    stored: Spell
) {
    const patch = editPatch({
        before: payloadInput(seed),
        after: payloadInput(next),
        stored,
        groups: spellGroupsOf(seed, next),
    });

    const parsed: Record<string, unknown> = formToPayload(next);

    return Object.fromEntries(
        Object.entries(patch).map(([key, value]) => [
            key,
            key in parsed ? parsed[key] : value,
        ])
    ) as EditPatch<ReturnType<typeof formToPayload>>;
}

export interface SpellFormIssue {
    fieldKey: string | null;
    message: string;
    params?: ErrorParams;
}

/** First problem the server would reject, or null; `fieldKey`/`message` are translation keys. */
export function spellFormIssue(
    form: SpellFormData,
    { spellRank }: Pick<Required<SystemLimits>, 'spellRank'> = DEFAULT_LIMITS,
    stored?: Pick<SpellFormData, 'level'>
): SpellFormIssue | null {
    if (!form.name.trim())
        return {
            fieldKey: null,
            message: 'spellEditor.validation.nameRequired',
        };

    const parsed = createSpellSchema.safeParse(payloadInput(form));

    const issue = parsed.error?.issues[0];

    // the schema admits the widest rank of any system; a stored one is saved back as it is
    const rank =
        form.level === stored?.level
            ? undefined
            : limitIssue(form.level, spellRank);

    if (rank && issue?.path[0] !== 'name')
        return { fieldKey: issueFieldKey(['level']), ...rank };

    if (!issue) return null;

    return {
        fieldKey: issueFieldKey(issue.path),
        message: issue.message,
        params: issueParams(issue as { message: string; params?: ErrorParams }),
    };
}
