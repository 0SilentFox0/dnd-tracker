import { textRef } from '@/lib/i18n/translate/text-ref';
import { mechanicVeil } from '@/lib/utils/battle/log/mechanic-lines';
import { isRecord } from '@/lib/utils/common/records/is-record';
import { readyNameRef } from '@/lib/utils/rules/mechanics/custom-mechanics';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';

/** The names of the mechanics and thresholds a player may not read */
export interface HiddenNames {
    exact: ReadonlySet<string>;
    /** Names the DM wrote, looked for inside plain texts too; an id of a ready mechanic is an ordinary word there */
    written: readonly string[];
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

const TEXT_KEYS: ReadonlySet<string> = new Set(['resultText', 'log']);

const HIDDEN_TEXT = '?';

const hiddenRef = () => textRef('abilityText.log.hiddenAbility');

const refKey = (ref: unknown) => JSON.stringify(ref);

/** `allies`: for the data of the other side, whose "allies" scales are closed to the reader too */
export function hiddenNamesOf(
    rules: Ruleset,
    { allies = false } = {}
): HiddenNames | null {
    const veils = allies ? ['dm', 'allies'] : ['dm'];

    const exact = new Set<string>();

    const written = new Set<string>();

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

        add(m.name);

        if (m.name || !m.ready) continue;

        exact.add(m.ready);
        exact.add(refKey(readyNameRef(m.ready)));
    }

    for (const scale of rules.scales?.list ?? [])
        if (veils.includes(scale.visibleTo))
            for (const threshold of scale.thresholds ?? []) add(threshold.name);

    return exact.size ? { exact, written: [...written] } : null;
}

const inText = (text: string, { written }: HiddenNames) =>
    written.reduce((out, name) => out.split(name).join(HIDDEN_TEXT), text);

const isHiddenName = (value: unknown, { exact, written }: HiddenNames) => {
    if (typeof value !== 'string')
        return isRecord(value) && exact.has(refKey(value));

    // a source is also written as `Name (owner)`
    return exact.has(value) || written.some((n) => value.startsWith(`${n} (`));
};

interface Scrub {
    hidden: HiddenNames;
    skip?: string;
}

function walk(value: unknown, at: Scrub, key = '', params = false): unknown {
    if (NAME_KEYS.has(key) && isHiddenName(value, at.hidden))
        return params || typeof value !== 'string' ? hiddenRef() : HIDDEN_TEXT;

    if (typeof value === 'string')
        return TEXT_KEYS.has(key) ? inText(value, at.hidden) : value;

    if (Array.isArray(value)) {
        const out = value.map((item) => walk(item, at, key, params));

        return out.some((item, i) => item !== value[i]) ? out : value;
    }

    if (!isRecord(value)) return value;

    let changed = false;

    const out = Object.fromEntries(
        Object.entries(value).map(([k, v]) => {
            // the name of a participant is no secret of a mechanic
            const next =
                k === 'basicInfo' || k === at.skip
                    ? v
                    : walk(v, at, k, params || k === 'params');

            changed ||= next !== v;

            return [k, next];
        })
    );

    if (!changed) return value;

    // an ability is shown by its label: give the masked one a translated wording
    const ability = 'key' in value || value.type === 'mechanic';

    return ability && out.name !== value.name
        ? { ...out, label: hiddenRef() }
        : out;
}

/** The same value when there is nothing to hide in it */
export function scrubHiddenNames<T>(
    value: T,
    hidden: HiddenNames | null,
    { skip }: { skip?: string } = {}
): T {
    return hidden ? (walk(value, { hidden, skip }) as T) : value;
}
