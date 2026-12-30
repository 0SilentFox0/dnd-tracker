import {
    moduleVocab,
    type ModuleVocabFlagged,
    type ModuleVocabId,
    type VocabEntry,
} from '@/lib/utils/rules/systems/vocab';

const CORE_ACTION_TYPES = [
    {
        id: 'retaliation',
        counter: true,
        serverLabel: true,
        fx: 'attack',
        logged: true,
        blockFlag: 'noRetaliation',
        label: {
            title: 'battleLog.offTurn.titles.retaliation',
            noun: 'battleLog.offTurn.nouns.retaliation',
            result: 'battleLog.offTurn.counterResult',
        },
    },
    {
        id: 'opportunity',
        counter: true,
        serverLabel: true,
        fx: 'attack',
        logged: true,
        label: {
            title: 'battleLog.offTurn.titles.opportunity',
            noun: 'battleLog.offTurn.nouns.opportunity',
            result: 'battleLog.offTurn.counterResult',
        },
    },
] as const satisfies readonly VocabEntry<'actionTypes'>[];

type CoreActionType = (typeof CORE_ACTION_TYPES)[number]['id'];

/** Action types beyond the ones every attack flow writes: core's and every installed module's */
export type ModuleActionType = CoreActionType | ModuleVocabId<'actionTypes'>;

/** Action types a server-driven attack can be labelled with in the log */
export type ServerLabelType =
    | CoreActionType
    | ModuleVocabFlagged<'actionTypes', 'serverLabel'>;

export const actionTypeVocab = (): readonly VocabEntry<'actionTypes'>[] => [
    ...CORE_ACTION_TYPES,
    ...moduleVocab('actionTypes'),
];

export const isCounterAction = (type: string): boolean =>
    actionTypeVocab().some((e) => e.id === type && e.counter === true);

/** Entries that render and resolve like a plain attack in the fx layer */
export const isAttackFxAction = (type: string): boolean =>
    actionTypeVocab().some((e) => e.id === type && e.fx === 'attack');

export const moduleLoggedActionTypes = (): readonly string[] =>
    actionTypeVocab()
        .filter((e) => e.logged)
        .map((e) => e.id);

/** Flags that stop the attacker from being struck back */
export const counterBlockFlags = (): readonly string[] =>
    actionTypeVocab().flatMap((e) => (e.blockFlag ? [e.blockFlag] : []));

/** The log type a server counter-strike is stored under */
export const counterActionType = (): ServerLabelType => {
    const entry = actionTypeVocab().find((e) => e.counter && e.fx === 'attack');

    if (!entry) throw new Error('no counter-strike action type is installed');

    return entry.id as ServerLabelType;
};
