import type { CharacterLogKindValue } from '@/lib/constants/characters/log';
import { joinLines, textRef } from '@/lib/i18n/translate/text-ref';
import type { RestAbilityGain } from '@/lib/utils/characters/resources/rest-abilities';
import { asRecord } from '@/lib/utils/common/records/json';
import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';
import { scaleLabel } from '@/lib/utils/rules/scales/label';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems/lookup';
import {
    moduleVocab,
    type ModuleVocabId,
} from '@/lib/utils/rules/systems/vocab';
import type { CharacterLogEntry } from '@/types/characters/operations';
import type { ReserveView } from '@/types/magic-conversion';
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

interface SpellTravel {
    markerName?: string;
    companions?: number;
}

const describeSpellTravel = (
    spell: string,
    { markerName, companions = 0 }: SpellTravel
): DescribedLog => ({
    key: markerName ? 'rest.log.spellTravel' : 'rest.log.spellTravelSecret',
    params: { spell, ...(markerName && { marker: markerName }), companions },
});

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

    const reserve = gains.filter((g) => g.reserve).length;

    const idle = gains.some((g) => g.noEffect);

    return {
        key:
            reserve || idle
                ? 'rest.log.restAbilityMagic'
                : 'rest.log.restAbility',
        params: {
            kind,
            abilities: [...new Set(gains.map((g) => g.ability))].join(', '),
            tempHp: sum((g) => g.tempHp),
            healed: sum((g) => g.healed),
            slots: gains.filter((g) => g.slotLevel !== undefined && !g.reserve)
                .length,
            ...((reserve || idle) && { reserve, idle: idle ? 'yes' : 'no' }),
        },
    };
}

/** A player's copy of the data carries no hidden scale, so none is named */
function scaleChanges(
    { before, after }: Record<string, unknown>,
    rules: Ruleset
): LogLine[] {
    const read = (value: unknown, id: string) =>
        asRecord(asRecord(value).scales)[id];

    return rules.scales.list.flatMap((scale) => {
        const from = read(before, scale.id);

        const to = read(after, scale.id);

        return from === to
            ? []
            : [
                  textRef('rest.log.scaleChange', {
                      scale: scaleLabel(scale),
                      // a number never written is the start of the scale
                      from: Number(from ?? scale.start),
                      to: Number(to ?? scale.start),
                  }),
              ];
    });
}

function resourcesEditLog(
    d: Record<string, unknown>,
    rules: Ruleset
): DescribedLog {
    const changes = scaleChanges(d, rules);

    return changes.length
        ? {
              key: 'rest.log.resourcesEditScales',
              textParams: { changes: joinLines(changes, ', ') },
          }
        : { key: 'rest.log.resourcesEdit' };
}

function restLog(
    kind: 'short' | 'long',
    d: Record<string, unknown>
): DescribedLog {
    if (kind === 'short' && typeof d.spell === 'string')
        return { key: 'rest.log.shortRestSpell', params: { spell: d.spell } };

    return (
        restAbilityLog(kind, d) ?? {
            key: kind === 'short' ? 'rest.log.shortRest' : 'rest.log.longRest',
        }
    );
}

/** What is left of the reserve a payment switch gave */
function reserveLine(view: ReserveView | undefined): LogLine {
    switch (view?.kind) {
        case 'mana':
            return textRef('rest.log.magicLeft.mana', {
                name: view.name || textRef('rest.log.payment.mana'),
                left: view.left,
                max: view.max,
            });
        case 'charges':
            return textRef('rest.log.magicLeft.charges', {
                left: view.left,
                max: view.max,
            });
        case 'slots':
        case 'copies':
            return textRef(`rest.log.magicLeft.${view.kind}`, {
                rows: joinLines(
                    view.rows.map(({ level, left, max, apart }) =>
                        apart
                            ? textRef('rest.log.magicLeft.apart', {
                                  level,
                                  left,
                                  max,
                              })
                            : `${level}: ${left}/${max}`
                    ),
                    ' · '
                ),
            });
        default:
            return textRef('rest.log.magicLeft.none');
    }
}

function magicConvertLog(d: Record<string, unknown>): DescribedLog {
    const view = asRecord(d.view) as Partial<
        Record<'before' | 'after', ReserveView>
    >;

    // the DM's copy still carries the scale id
    const payment = (value: unknown, side?: ReserveView) => {
        const kind = String(value ?? '').split(':')[0] as MagicPayment;

        return textRef(
            kind === 'system' && side?.kind === 'slots'
                ? 'rest.log.payment.slots'
                : `rest.log.payment.${kind}`
        );
    };

    return {
        key: 'rest.log.magicConvert',
        textParams: {
            from: payment(d.from, view.before),
            to: payment(d.to, view.after),
            left: reserveLine(view.after),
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
            return restLog(e.kind === 'short_rest' ? 'short' : 'long', d);
        case 'rest_closed':
            return { key: 'rest.log.restClosed' };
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
            return resourcesEditLog(d, rules);
        case 'magic_convert':
            return magicConvertLog(d);
        case 'choices_edit':
            return { key: 'rest.log.choicesEdit' };
        case 'spell_cast': {
            const test = d.test as { success?: boolean; mishap?: boolean };

            const travel = d.travel as SpellTravel | undefined;

            if (travel && typeof travel === 'object')
                return describeSpellTravel(String(d.name ?? ''), travel);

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
                    mishap: yes(
                        test && typeof test === 'object' && test.mishap
                    ),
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
