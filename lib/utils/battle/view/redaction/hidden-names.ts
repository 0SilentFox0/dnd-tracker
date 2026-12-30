// in the browser graph of the battle pages: no schema, no ability registry
import { HIDDEN_TEXT } from './hidden-text';
import type { BattleKnowledge } from './knowledge';

import { lineKey, textRef } from '@/lib/i18n/translate/text-ref';
import { maskPlain } from '@/lib/utils/battle/view/rename';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { mechanicVeil } from '@/lib/utils/rules/mechanics/veil';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';

/** The names of the mechanics and thresholds a player may not read */
export interface HiddenNames {
    exact: ReadonlySet<string>;
    /** Names the DM wrote, looked for inside plain texts too; an id of a ready mechanic is an ordinary word there */
    written: readonly string[];
    /** Ids of the ready mechanics that go by their catalog name */
    unnamed: ReadonlySet<string>;
    /** `mechanic:<id>` and `scale:<id>`, as ability keys begin */
    sources: ReadonlySet<string>;
}

const NAME_KEYS: ReadonlySet<string> = new Set([
    'name',
    'label',
    'abilityName',
    'sourceName',
    'skillName',
    'spellName',
    'ability',
    'effect',
    'spell',
]);

/** Strings of a log entry that may hold a name among other words */
const TEXT_KEYS: ReadonlySet<string> = new Set([
    'resultText',
    'log',
    'label',
    'source',
]);

/** Params that are codes or name what a creature owns, never a mechanic */
const OWN_PARAMS: ReadonlySet<string> = new Set([
    'message',
    'separator',
    'type',
    'damageType',
    'kind',
    'veil',
    'weapon',
    'attack',
    'item',
    'artifact',
    'spell',
]);

/** Keys that never carry the name of a participant */
const ABILITY_KEYS: ReadonlySet<string> = new Set([
    'ability',
    'effect',
    'effects',
    'names',
]);

/** Ability keys that say for sure whose ability it is */
const KNOWN_SOURCE =
    /^(skill|race|artifact|unit|character|class|feat|spell|sheet|mechanic|scale):[^:#@]+/;

const hiddenRef = () => textRef('abilityText.log.hiddenAbility');

const READY_NAME_KEY = /(?:^|\.)readyMechanics\.([^.]+)\.name$/;

/** Read structurally: building the reference would pull the `rules` texts into battle routes */
function namesUnnamed(
    { message, ...rest }: Record<string, unknown>,
    { unnamed }: HiddenNames
): boolean {
    const found =
        typeof message === 'string' && READY_NAME_KEY.exec(message)?.[1];

    return !!found && !Object.keys(rest).length && unnamed.has(found);
}

/** `allies`: for the data of the other side, whose "allies" scales are closed to the reader too */
export function hiddenNamesOf(
    rules: Ruleset,
    { allies = false } = {}
): HiddenNames | null {
    const veils = allies ? ['dm', 'allies'] : ['dm'];

    const exact = new Set<string>();

    const written = new Set<string>();

    const sources = new Set<string>();

    const unnamed = new Set<string>();

    const add = (name: string | undefined) => {
        if (!name) return;

        exact.add(name);
        written.add(name);
    };

    for (const m of rules.customMechanics?.list ?? []) {
        const source = { type: 'mechanic', id: m.id, name: m.name };

        const veil = mechanicVeil(rules, {
            ...m.ability,
            source,
        } as ResolvedAbility);

        if (!veils.includes(veil)) continue;

        sources.add(`mechanic:${m.id}`);
        add(m.name);

        if (m.name || !m.ready) continue;

        exact.add(m.ready);
        unnamed.add(m.ready);
    }

    for (const scale of rules.scales?.list ?? []) {
        if (!veils.includes(scale.visibleTo)) continue;

        sources.add(`scale:${scale.id}`);

        for (const threshold of scale.thresholds ?? []) add(threshold.name);
    }

    return exact.size
        ? { exact, written: [...written], unnamed, sources }
        : null;
}

/** The ability a record belongs to, when it says so */
function sourceOf(value: Record<string, unknown>): string | undefined {
    const { source, abilityKey, key, id } = value;

    if (isRecord(source) && typeof source.type === 'string')
        return `${source.type}:${source.id}`;

    for (const candidate of [abilityKey, key, id]) {
        const found =
            typeof candidate === 'string' && KNOWN_SOURCE.exec(candidate);

        if (found) return found[0];
    }

    return undefined;
}

interface Scrub {
    hidden: HiddenNames;
    /** A log entry has no sources: every string of its params is looked at */
    log: boolean;
    participants: ReadonlySet<string>;
    /** Names a reader knows anyway, kept inside texts */
    words: ReadonlyMap<string, string>;
    skip?: string;
}

interface Place {
    key: string;
    params?: boolean;
    /** The record around belongs to an ability that is not hidden */
    open?: boolean;
    applied?: boolean;
}

const isHidden = (value: string, { exact, written }: HiddenNames) =>
    // a source is also written as `Name (owner)`
    exact.has(value) || written.some((n) => value.startsWith(`${n} (`));

function scrubString(value: string, at: Scrub, place: Place): unknown {
    const { key, params, open, applied } = place;

    if (open) return value;

    if (params && OWN_PARAMS.has(key)) return value;

    if (at.participants.has(value) && !ABILITY_KEYS.has(key)) return value;

    if (params)
        return isHidden(value, at.hidden)
            ? hiddenRef()
            : maskPlain(value, at.words);

    if (NAME_KEYS.has(key) && isHidden(value, at.hidden)) return HIDDEN_TEXT;

    // the id an applied effect of the log is told apart by is its name
    if (applied && key === 'id' && at.hidden.exact.has(value))
        return HIDDEN_TEXT;

    return at.log && TEXT_KEYS.has(key) ? maskPlain(value, at.words) : value;
}

function walk(value: unknown, at: Scrub, place: Place): unknown {
    if (typeof value === 'string') return scrubString(value, at, place);

    if (Array.isArray(value)) {
        const out = value.map((item) => walk(item, at, place));

        return out.some((item, i) => item !== value[i]) ? out : value;
    }

    if (!isRecord(value)) return value;

    const { key, params } = place;

    if (
        (params || NAME_KEYS.has(key)) &&
        !place.open &&
        namesUnnamed(value, at.hidden)
    )
        return hiddenRef();

    const source = at.log ? undefined : sourceOf(value);

    const open =
        source === undefined ? place.open : !at.hidden.sources.has(source);

    let changed = false;

    const out = Object.fromEntries(
        Object.entries(value).map(([k, v]) => {
            const kept =
                k === at.skip || (k === 'name' && 'participantId' in value);

            const next = kept
                ? v
                : walk(v, at, {
                      key: k,
                      params: params || k === 'params',
                      open,
                      applied: place.applied || k === 'appliedEffects',
                  });

            changed ||= next !== v;

            return [k, next];
        })
    );

    if (!changed) return value;

    // abilities and effects are shown by their label: give the masked one a translated wording
    const titled =
        'key' in value || value.type === 'mechanic' || 'duration' in value;

    return titled && out.name !== value.name
        ? { ...out, label: hiddenRef() }
        : out;
}

const NOBODY: ReadonlySet<string> = new Set();

const scrubData = <T>(value: T, hidden: HiddenNames, skip?: string): T =>
    walk(
        value,
        {
            hidden,
            log: false,
            participants: NOBODY,
            words: new Map(),
            skip,
        },
        { key: '' }
    ) as T;

/** The same value when there is nothing to hide in it */
export const scrubHiddenNames = <T>(
    value: T,
    hidden: HiddenNames | null
): T => (hidden ? scrubData(value, hidden) : value);

const MECHANIC_FIELDS = [
    'activeEffects',
    'pendingChecks',
    'resolvedAbilities',
] as const;

/** Only what a mechanic puts on a participant: own attacks, spells and items keep their names */
export function scrubParticipant<
    T extends { battleData?: Partial<BattleParticipant['battleData']> },
>(value: T, hidden: HiddenNames | null, { skip }: { skip?: string } = {}): T {
    const { battleData } = value;

    if (!hidden || !battleData) return value;

    const masked = MECHANIC_FIELDS.flatMap((field) => {
        const list = battleData[field];

        const next = list && scrubData(list, hidden, skip);

        return next === list ? [] : [[field, next] as const];
    });

    return masked.length
        ? {
              ...value,
              battleData: { ...battleData, ...Object.fromEntries(masked) },
          }
        : value;
}

function logScrub(
    hidden: HiddenNames,
    participants: readonly BattleParticipant[],
    spellName?: string
): Scrub {
    const names = participants.map((p) => p.basicInfo.name);

    const own = [
        ...names,
        ...participants.flatMap((p) =>
            (p.battleData.attacks ?? []).map((a) => a.name)
        ),
        ...(spellName ? [spellName] : []),
    ];

    return {
        hidden,
        log: true,
        participants: new Set(spellName ? [...names, spellName] : names),
        words: new Map([
            ...hidden.written.map((n) => [n, HIDDEN_TEXT] as const),
            ...own.map((n) => [n, n] as const),
        ]),
    };
}

export function scrubLogEntry(
    entry: BattleAction,
    hidden: HiddenNames | null,
    participants: readonly BattleParticipant[]
): BattleAction {
    if (!hidden) return entry;

    const at = logScrub(hidden, participants, entry.actionDetails?.spellName);

    return walk(entry, at, { key: '' }) as BattleAction;
}

/** Traits are merged with the log by label, so they are masked exactly as its damage steps are */
export function scrubKnowledge(
    knowledge: BattleKnowledge,
    hidden: HiddenNames | null,
    participants: readonly BattleParticipant[]
): BattleKnowledge {
    if (!hidden) return knowledge;

    const at = logScrub(hidden, participants);

    return Object.fromEntries(
        Object.entries(knowledge).map(([id, enemy]) => {
            const traits = enemy.traits.map(
                (t) => walk(t, at, { key: '' }) as typeof t
            );

            const unique = new Map(traits.map((t) => [lineKey(t.label), t]));

            return [id, { ...enemy, traits: [...unique.values()] }];
        })
    );
}
