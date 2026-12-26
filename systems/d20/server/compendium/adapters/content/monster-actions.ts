import { renderEntries } from '../../entries';
import {
    type MonsterStats,
    parseAttack,
    parseMultiattack,
    plainName,
} from '../monster-attacks';
import { CastingBuilder } from '../monster-casting';
import { legendaryResistances } from '../monster-traits';

import {
    type Ability,
    type AdapterContext,
    issue,
} from '@/lib/server/systems/kit/compendium';
import { array, object, str } from '@/lib/utils/common/records/json-read';
import { coreTrait } from '@/systems/d20/server/compendium/derive/monster-core-traits';

export const MONSTER_FIELDS = [
    'trait',
    'action',
    'bonus',
    'reaction',
    'legendary',
    'spellcasting',
] as const;

const renderRaw = (entries: unknown[]): string =>
    entries.map((e) => (typeof e === 'string' ? e : '')).join(' ');

interface MonsterActions {
    attacks: Array<Record<string, unknown>>;
    abilities: Ability[];
    multiattack: number;
    resistances: ReturnType<typeof legendaryResistances> | undefined;
    unhandled: Record<string, unknown[]>;
}

export function collectActions(
    row: Record<string, unknown>,
    ctx: AdapterContext,
    stats: MonsterStats,
    casting: CastingBuilder
): MonsterActions {
    const out: MonsterActions = {
        attacks: [],
        abilities: [],
        multiattack: 1,
        resistances: undefined,
        unhandled: {},
    };

    const keep = (field: string, item: unknown) =>
        (out.unhandled[field] ??= []).push(item);

    for (const field of MONSTER_FIELDS) {
        for (const [index, item] of array(row[field]).entries()) {
            const entry = object(item);

            const name = plainName(str(entry.name));

            if (field === 'spellcasting') {
                casting.block(item);
                keep(field, { name, entries: array(entry.headerEntries) });
                continue;
            }

            if (field === 'legendary') {
                keep(field, item);
                continue;
            }

            const entries = array(entry.entries);

            const core =
                field === 'trait'
                    ? coreTrait(name, renderRaw(entries))
                    : undefined;

            if (core) {
                out.abilities.push({
                    id: `trait-${
                        name
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, '') || index
                    }`,
                    name,
                    description: renderEntries(entries).text,
                    ...core,
                });
                continue;
            }

            if (
                field === 'trait' &&
                /^Legendary Resistance \(\d+\/Day/i.test(name)
            ) {
                out.resistances = legendaryResistances([item]);
                continue;
            }

            if (
                field === 'action' &&
                collectAttack(out, ctx, { stats, item, name, entries, index })
            )
                continue;

            if (
                field !== 'trait' &&
                casting.action(str(entry.name), renderRaw(entries))
            ) {
                keep(field, item);
                continue;
            }

            keep(field, item);
            ctx.issues.push(
                issue(
                    'MANUAL_MONSTER_ACTION',
                    `${ctx.path}.${field}[${index}]`,
                    'warning',
                    { variant: 'action', name: name || `#${index + 1}` }
                )
            );
        }
    }

    return out;
}

/** Multiattack or a parsable attack from an action row; true when the row was consumed. */
function collectAttack(
    out: MonsterActions,
    ctx: AdapterContext,
    row: {
        stats: MonsterStats;
        item: unknown;
        name: string;
        entries: unknown[];
        index: number;
    }
): boolean {
    const { stats, item, name, entries, index } = row;

    const multi = parseMultiattack({ name, entries });

    if (multi) {
        out.multiattack = multi.count;
        (out.unhandled.action ??= []).push(item);

        if (multi.complex)
            ctx.issues.push(
                issue(
                    'MANUAL_MULTIATTACK_DETAIL',
                    `${ctx.path}.action[${index}]`,
                    'warning'
                )
            );

        return true;
    }

    const parsed = parseAttack(
        { name: str(object(item).name), entries },
        stats
    );

    if (!parsed) return false;

    out.attacks.push(parsed.row);

    if (parsed.rider)
        ctx.issues.push(
            issue(
                'MANUAL_ATTACK_RIDER',
                `${ctx.path}.action[${index}]`,
                'warning',
                { name }
            )
        );

    if (parsed.mixedDamage)
        ctx.issues.push(
            issue(
                'MONSTER_ATTACK_MIXED_DAMAGE',
                `${ctx.path}.action[${index}]`,
                'warning',
                { name }
            )
        );

    return true;
}
