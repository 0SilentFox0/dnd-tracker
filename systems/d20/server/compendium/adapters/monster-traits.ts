import { renderEntries } from '../entries';
import { plainName } from './monster-attacks';
import { ABILITIES } from './shared';

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import {
    type Ability,
    type Effect,
    isMechanicalConditionKey,
} from '@/lib/server/systems/kit/compendium';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { clamp } from '@/lib/utils/common/clamp';
import { array, object, str } from '@/lib/utils/common/json-read';
import { allConditionKeys } from '@/lib/utils/rules/systems/lookup';

const DAMAGE_TYPES = new Set([
    'acid',
    'bludgeoning',
    'cold',
    'fire',
    'force',
    'lightning',
    'necrotic',
    'piercing',
    'poison',
    'psychic',
    'radiant',
    'slashing',
    'thunder',
]);

const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface Defenses {
    abilities: Ability[];
    unresolved: string[];
    nonMagicalApprox: boolean;
}

function flatten(
    raw: unknown,
    key: string,
    out: { values: string[]; unresolved: string[]; conditional: boolean },
    conditional = false
) {
    for (const entry of array(raw)) {
        if (typeof entry === 'string') {
            out.values.push(entry.toLowerCase());
            out.conditional ||= conditional;
        } else {
            const obj = object(entry);

            const nested = obj[key];

            if (Array.isArray(nested))
                flatten(
                    nested,
                    key,
                    out,
                    conditional ||
                        obj.cond === true ||
                        typeof obj.note === 'string'
                );
            else if (
                typeof obj.special === 'string' &&
                (DAMAGE_TYPES.has(obj.special.toLowerCase()) ||
                    key === 'conditionImmune')
            )
                out.values.push(obj.special.toLowerCase());
            else out.unresolved.push(`${key}: ${JSON.stringify(entry)}`);
        }
    }
}

export function defenseAbilities(row: Record<string, unknown>): Defenses {
    const abilities: Ability[] = [];

    const unresolved: string[] = [];

    let nonMagicalApprox = false;

    const damage: Array<[string, string, number]> = [
        ['resist', 'Damage Resistances', 50],
        ['immune', 'Damage Immunities', 100],
        ['vulnerable', 'Damage Vulnerabilities', -100],
    ];

    for (const [key, name, percent] of damage) {
        if (row[key] === undefined) continue;

        const out = { values: [] as string[], unresolved, conditional: false };

        flatten(row[key], key, out);

        const types = [
            ...new Set(out.values.filter((v) => DAMAGE_TYPES.has(v))),
        ];

        unresolved.push(
            ...out.values
                .filter((v) => !DAMAGE_TYPES.has(v))
                .map((v) => `${key}: ${v}`)
        );

        nonMagicalApprox ||= out.conditional;

        if (types.length > 0)
            abilities.push({
                id:
                    key === 'resist'
                        ? 'damage-resistances'
                        : key === 'immune'
                          ? 'damage-immunities'
                          : 'damage-vulnerabilities',
                name,
                description: types.map(title).join(', '),
                trigger: { event: 'passive' },
                effects: types.map(
                    (damageType): Effect => ({
                        kind: 'flag',
                        flag: 'resistance',
                        damageType,
                        percent,
                    })
                ),
            });
    }

    if (row.conditionImmune !== undefined) {
        const out = { values: [] as string[], unresolved, conditional: false };

        flatten(row.conditionImmune, 'conditionImmune', out);

        const valid = [...new Set(out.values)].filter(
            (v) =>
                isMechanicalConditionKey(v) || allConditionKeys().includes(v)
        );

        unresolved.push(
            ...out.values
                .filter((v) => !valid.includes(v))
                .map((v) => `conditionImmune: ${v}`)
        );

        if (valid.length > 0)
            abilities.push({
                id: 'condition-immunities',
                name: 'Condition Immunities',
                description: valid.map(title).join(', '),
                trigger: { event: 'passive' },
                effects: [
                    {
                        kind: 'flag',
                        flag: 'conditionImmunity',
                        conditions: valid as never,
                    },
                ],
            });
    }

    return { abilities, unresolved, nonMagicalApprox };
}

export function saveProficiencies(
    raw: unknown,
    scores: Partial<Record<AbilityKey, number>> | null
): AbilityKey[] {
    const saves = object(raw);

    return ABILITY_KEYS.filter((key) => {
        const short =
            Object.entries(ABILITIES).find(([, long]) => long === key)?.[0] ??
            '';

        const listed = str(saves[short]).trim();

        const total = Number(listed.replace(/^\+/, ''));

        return (
            listed !== '' &&
            Number.isFinite(total) &&
            scores?.[key] !== undefined &&
            total > getAbilityModifier(scores[key])
        );
    });
}

export function legendaryResistances(
    traits: unknown
): { count: number; lair?: number } | undefined {
    for (const trait of array(traits)) {
        const name = str(object(trait).name);

        const m = /^Legendary Resistance \((\d+)\/Day/i.exec(name);

        if (m)
            return {
                count: Number(m[1]),
                ...(/or (\d+)\/Day in Lair/i.exec(name) && {
                    lair: Number(/or (\d+)\/Day in Lair/i.exec(name)?.[1]),
                }),
            };
    }
}

const slug = (s: string) =>
    s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

export function legendaryAbilities(
    raw: unknown,
    attackNames: readonly string[]
): { abilities: Ability[]; manual: string[] } {
    const abilities: Ability[] = [];

    const manual: string[] = [];

    for (const [index, value] of array(raw).entries()) {
        const entry = object(value);

        const name = plainName(str(entry.name)).replace(
            /\s*\(Costs? (\d) Actions?\)/i,
            ''
        );

        if (!name) continue;

        const cost = Number(
            /\(Costs? (\d) Actions?\)/i.exec(str(entry.name))?.[1] ?? 1
        );

        const text = renderEntries(entry.entries).text;

        const choice = /makes (?:a|an|one) ([^.]+?) attack/i
            .exec(text)?.[1]
            .toLowerCase();

        const attack = attackNames.find((n) =>
            choice?.split(/ or /).some((c) => c.trim() === n.toLowerCase())
        );

        if (!attack) manual.push(name);

        abilities.push({
            id: `legendary-${slug(name) || index}`,
            name,
            description: text,
            trigger: { event: 'action' },
            limits: { legendaryCost: clamp(cost, 1, 3) },
            ...(attack && { perform: { kind: 'attack', attack } }),
            effects: [{ kind: 'note', text: name }],
        });
    }

    return { abilities, manual };
}

