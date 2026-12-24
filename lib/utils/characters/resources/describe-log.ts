import type { CharacterLogKindValue } from '@/lib/constants/character-log';
import type { RestAbilityGain } from '@/lib/utils/characters/resources/rest-abilities';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import {
    moduleVocab,
    type ModuleVocabId,
} from '@/lib/utils/rules/systems/vocab';
import type { CharacterLogEntry } from '@/types/character-operations';
import type { LogLine } from '@/types/text';

type CoreLogKind = Exclude<
    CharacterLogKindValue,
    ModuleVocabId<'characterLogTypes'>
>;

const TOGGLE_TYPES: readonly string[] = moduleVocab('characterLogTypes')
    .filter((t) => t.toggle)
    .map((t) => t.id);

export interface DescribedLog {
    key: string;
    params?: Record<string, string | number>;
    textParams?: Record<string, LogLine>;
}

const PRIMITIVE = (v: unknown): v is string | number =>
    typeof v === 'string' || typeof v === 'number';

function fromSystem(line: LogLine): DescribedLog {
    if (typeof line === 'string') return { key: line };

    const params: Record<string, string | number> = {};

    const textParams: Record<string, LogLine> = {};

    for (const [k, v] of Object.entries(line.params ?? {}))
        if (PRIMITIVE(v)) params[k] = v;
        else textParams[k] = v;

    return {
        key: line.message,
        ...(line.params && { params }),
        ...(Object.keys(textParams).length > 0 && { textParams }),
    };
}

function restAbilityLog(
    kind: 'short' | 'long',
    d: Record<string, unknown>
): DescribedLog | null {
    const gains = Array.isArray(d.restAbilities)
        ? (d.restAbilities as RestAbilityGain[])
        : [];

    if (!gains.length) return null;

    const sum = (pick: (g: RestAbilityGain) => number | undefined) =>
        gains.reduce((n, g) => n + (pick(g) ?? 0), 0);

    return {
        key: 'rest.log.restAbility',
        params: {
            kind,
            abilities: [...new Set(gains.map((g) => g.ability))].join(', '),
            tempHp: sum((g) => g.tempHp),
            healed: sum((g) => g.healed),
            slots: gains.filter((g) => g.slotLevel !== undefined).length,
        },
    };
}

/** A line written before a builtin module was switched off keeps its describer */
const describersOf = ({ system }: Ruleset) =>
    [system, { key: system.key, modules: [] }].flatMap(
        (s) => ruleSystemOf({ system: s }).characterLog?.describe ?? []
    );

export function describeCharacterLog(
    e: Pick<CharacterLogEntry, 'kind' | 'data'>,
    rules: Ruleset
): DescribedLog {
    const d = e.data;

    const num = (k: string) =>
        typeof d[k] === 'number' ? (d[k] as number) : 0;

    const yes = (v: unknown) => (v ? 'yes' : 'no');

    if (TOGGLE_TYPES.includes(e.kind))
        return {
            key: `rest.log.${e.kind}${d.value ? 'Gained' : 'Removed'}`,
        };

    for (const describe of describersOf(rules)) {
        const line = describe(e.kind, d);

        if (line) return fromSystem(line);
    }

    switch (e.kind as CoreLogKind) {
        case 'check':
        case 'save':
            return {
                key: 'rest.log.roll',
                params: {
                    hasLabel: yes(d.label),
                    label: String(d.label ?? ''),
                    autoFail: yes(d.autoFail),
                    manualCrit: yes(d.manualCrit),
                    rolls: Array.isArray(d.rolls)
                        ? (d.rolls as number[]).join(' / ')
                        : '',
                    total: num('total'),
                    mode: String(d.mode),
                    ...Object.fromEntries(
                        TOGGLE_TYPES.map((id) => [id, yes(d[id])])
                    ),
                },
            };
        case 'session':
            return { key: 'rest.log.session' };
        case 'short_rest':
        case 'long_rest':
            return (
                restAbilityLog(e.kind === 'short_rest' ? 'short' : 'long', d) ?? {
                    key:
                        e.kind === 'short_rest'
                            ? 'rest.log.shortRest'
                            : 'rest.log.longRest',
                }
            );
        case 'rest_closed':
            return { key: 'rest.log.restClosed' };
        case 'hit_die':
            return {
                key: 'rest.log.hitDie',
                params: {
                    die: num('die'),
                    roll: num('roll'),
                    healed: num('healed'),
                    hpBefore: num('hpBefore'),
                    hpAfter: num('hpAfter'),
                },
            };
        case 'arcane_recovery':
            return {
                key: 'rest.log.arcaneRecovery',
                params: { levels: num('levels') },
            };
        case 'xp':
            return {
                key: 'rest.log.xp',
                params: {
                    amount: `${num('amount') > 0 ? '+' : ''}${num('amount')}`,
                    total: num('total'),
                    hasNote: yes(typeof d.note === 'string'),
                    note: typeof d.note === 'string' ? d.note : '',
                },
            };
        case 'advance':
            return {
                key: 'rest.log.advance',
                params: {
                    kind: String(d.kind),
                    key: String(d.key),
                    from: num('from'),
                    to: num('to'),
                    cost: num('cost'),
                },
            };
        case 'resources_edit':
            return { key: 'rest.log.resourcesEdit' };
        case 'choices_edit':
            return { key: 'rest.log.choicesEdit' };
        case 'spell_cast': {
            const test = d.test as { success?: boolean; mishap?: boolean };

            const travel = d.travel as
                | { markerName?: string; companions?: number }
                | undefined;

            if (travel && typeof travel === 'object')
                return {
                    key: travel.markerName
                        ? 'rest.log.spellTravel'
                        : 'rest.log.spellTravelSecret',
                    params: {
                        spell: String(d.name ?? ''),
                        ...(travel.markerName && {
                            marker: travel.markerName,
                        }),
                        companions: travel.companions ?? 0,
                    },
                };

            return {
                key: 'rest.log.spellCast',
                params: {
                    spell: String(d.name ?? ''),
                    level: num('castLevel'),
                    ritual: yes(d.ritual),
                    test:
                        test && typeof test === 'object'
                            ? test.success
                                ? 'success'
                                : 'failure'
                            : 'none',
                    mishap: yes(test && typeof test === 'object' && test.mishap),
                },
            };
        }
        case 'dm_request':
            return {
                key: 'rest.log.dmRequest',
                params: {
                    spell: String(d.name ?? ''),
                    hasQuestion: yes(d.question),
                    question: String(d.question ?? ''),
                    answered: yes(d.answer),
                    answer: String(d.answer ?? ''),
                },
            };
        case 'battle_result':
            return {
                key: 'rest.log.battleResult',
                params: {
                    hpBefore: num('hpBefore'),
                    hpAfter: num('hpAfter'),
                    maxHp: num('maxHp'),
                    dead: yes(d.dead),
                },
            };
        default:
            return { key: 'rest.log.system' };
    }
}
