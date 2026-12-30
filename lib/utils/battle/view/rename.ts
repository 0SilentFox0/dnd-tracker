import nameTitles from './name-titles.json';

import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { BattleAction } from '@/types/battle/actions';
import type { LogLine, TextArg } from '@/types/text';

/** The name a participant goes by for somebody; undefined keeps the own one */
export type RenameOf = (participantId: string) => { name: string } | undefined;

const NO_NAMES: ReadonlyMap<string, string> = new Map();

function maskArg(arg: TextArg, names: ReadonlyMap<string, string>): TextArg {
    if (typeof arg === 'string') return maskPlain(arg, names);

    if (typeof arg === 'number') return arg;

    return {
        ...arg,
        ...(arg.params && {
            params: Object.fromEntries(
                Object.entries(arg.params).map(([k, v]) => [
                    k,
                    maskArg(v, names),
                ])
            ),
        }),
    };
}

const escapeRe = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const regexCache = new WeakMap<ReadonlyMap<string, string>, RegExp | null>();

const namesRegex = (names: ReadonlyMap<string, string>): RegExp | null => {
    if (regexCache.has(names)) return regexCache.get(names) ?? null;

    const keys = [...names.keys()]
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);

    const re = keys.length
        ? new RegExp(
              `(?<![\\p{L}\\p{N}])(?:${keys.map(escapeRe).join('|')})(?![\\p{L}\\p{N}])`,
              'gu'
          )
        : null;

    regexCache.set(names, re);

    return re;
};

/** Whole words only; Unicode letters, `\b` knows no Cyrillic */
export const maskPlain = (
    text: string,
    names: ReadonlyMap<string, string>
): string => {
    const re = namesRegex(names);

    return re ? text.replace(re, (m) => names.get(m) ?? m) : text;
};

const maskLogLine = (
    line: LogLine,
    names: ReadonlyMap<string, string>
): LogLine => {
    if (names.size === 0) return line;

    return typeof line === 'string'
        ? maskPlain(line, names)
        : (maskArg(line, names) as LogLine);
};

export const renameEffects = <E extends ActiveEffect>(
    effects: readonly E[],
    renameOf: RenameOf,
    names: ReadonlyMap<string, string> = NO_NAMES
): readonly E[] => {
    const masked = effects.map((e) => {
        const { source } = e;

        if (!source) return e;

        const name =
            renameOf(source.participantId)?.name ??
            maskPlain(source.name, names);

        const abilityName =
            source.abilityName && maskPlain(source.abilityName, names);

        return name === source.name && abilityName === source.abilityName
            ? e
            : {
                  ...e,
                  source: {
                      ...source,
                      name,
                      ...(abilityName && { abilityName }),
                  },
              };
    });

    return masked.some((e, i) => e !== effects[i]) ? masked : effects;
};

export function renameAction(
    e: BattleAction,
    renameOf: RenameOf,
    viewerNames: ReadonlyMap<string, string> = NO_NAMES
): BattleAction {
    let names = viewerNames; // copied on first rename so the shared viewer map is never mutated

    const rename = (id: string, current: string) => {
        const d = renameOf(id);

        if (!d) return current;

        if (names === viewerNames) names = new Map(viewerNames);

        (names as Map<string, string>).set(current, d.name);

        return d.name;
    };

    const actorName = rename(e.actorId, e.actorName);

    const targets = (e.targets ?? []).map((t) => ({
        ...t,
        participantName: rename(t.participantId, t.participantName),
    }));

    const hpChanges = (e.hpChanges ?? []).map((h) => ({
        ...h,
        participantName: rename(h.participantId, h.participantName),
    }));

    if (names.size === 0) return e;

    return {
        ...e,
        actorName,
        targets,
        hpChanges,
        resultText:
            typeof e.resultText === 'string'
                ? maskPlain(e.resultText, names)
                : e.resultText,
        ...(e.log && { log: e.log.map((l) => maskLogLine(l, names)) }),
    };
}

const idOf = (p: BattleParticipant) => p.basicInfo.id;

const NAME_TITLES: ReadonlySet<string> = new Set(nameTitles);

export const nameTokens = (name: string) =>
    name
        .split(/[^\p{L}\p{N}'’ʼ]+/u)
        .filter(
            (t) => t.length >= 3 && /^\p{Lu}/u.test(t) && !NAME_TITLES.has(t)
        );

/** What every name and unambiguous part of a name in a text turns into */
export const renamesOf = (
    participants: BattleParticipant[],
    renameOf: RenameOf
): ReadonlyMap<string, string> => {
    const count = new Map<string, number>();

    for (const p of participants)
        count.set(p.basicInfo.name, (count.get(p.basicInfo.name) ?? 0) + 1);

    const tokenOwners = new Map<string, number>();

    for (const p of participants)
        for (const t of new Set(nameTokens(p.basicInfo.name)))
            tokenOwners.set(t, (tokenOwners.get(t) ?? 0) + 1);

    const names = new Map<string, string>();

    for (const p of participants) {
        const d = renameOf(idOf(p));

        if (!d || count.get(p.basicInfo.name) !== 1) continue;

        names.set(p.basicInfo.name, d.name);

        for (const t of nameTokens(p.basicInfo.name))
            if (tokenOwners.get(t) === 1 && !count.has(t)) names.set(t, d.name);
    }

    const keys = [...names.keys()];

    for (const {
        basicInfo: { name },
    } of participants)
        if (!names.has(name) && keys.some((k) => name.includes(k)))
            names.set(name, name);

    return names;
};
