import { renderEntries } from '../entries';

import {
    type AdapterContext,
    type CompendiumRef,
    type Edition,
    issue,
    type JsonRecord,
    stableJson,
} from '@/lib/server/systems/kit/compendium';
import { array, num, object, str } from '@/lib/utils/common/records/json-read';
import { D20_SKILL_KEYS } from '@/systems/d20/constants/skills';

export const effectiveEdition = (value: unknown, fallback: unknown): Edition =>
    value === 'classic' || value === 'one'
        ? value
        : fallback === 'classic' || fallback === 'one'
          ? fallback
          : 'unknown';

export const ABILITIES: Readonly<Record<string, string>> = {
    str: 'strength',
    dex: 'dexterity',
    con: 'constitution',
    int: 'intelligence',
    wis: 'wisdom',
    cha: 'charisma',
};
export const SAVE_HALF = /\bhalf as much damage\b/i;
export const SKILLS = Object.fromEntries(
    D20_SKILL_KEYS.map((s) => [s.toLowerCase(), s])
);
export const titled = (v: string): string =>
    v
        .split('|')[0]
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .trim();
export const skillName = (s: string): string | undefined =>
    SKILLS[s.replace(/\s/g, '').toLowerCase()];

export function description(row: JsonRecord, ctx: AdapterContext): string {
    const rendered = renderEntries(
        [row.entries, row.entriesHigherLevel],
        `${ctx.path}.entries`
    );

    ctx.issues.push(...rendered.issues);

    return rendered.text;
}

export function unsupported(
    row: JsonRecord,
    handled: readonly string[],
    ctx: AdapterContext
): string {
    const common = new Set([
        'name',
        'source',
        'page',
        'edition',
        'additionalSources',
        'otherSources',
        'referenceSources',
        'alias',
        'entries',
        'entriesHigherLevel',
        'fluff',
        'foundryImg',
        'tokenHref',
        'hasFluffImages',
        'hasToken',
        'hasFluff',
        ...handled,
    ]);

    const notes: string[] = [];

    for (const [field, value] of Object.entries(row)) {
        if (common.has(field)) continue;

        const media = /^(?:foundry|fluff|hasFluff|token|soundClip)/i.test(
            field
        );

        ctx.issues.push(
            issue(
                media ? 'MEDIA_OR_FOUNDRY_SKIPPED' : 'UNSUPPORTED_FIELD',
                `${ctx.path}.${field}`
            )
        );

        if (!media) notes.push(`${field}: ${stableJson(value)}`);
    }

    return notes.join('\n');
}

/** Known skills of a `choose` row; `count` is left out of the format when it is one */
export function skillChoice(
    raw: unknown,
    path: string,
    ctx: AdapterContext
): { count: number; from: string[] } {
    const choose = object(raw);

    const listed = array(choose.from);

    const from = listed.flatMap((value, i) => {
        const id = skillName(str(value));

        if (!id)
            ctx.issues.push(
                issue('MANUAL_CUSTOM_SKILL', `${path}.from[${i}]`, 'warning')
            );

        return id ? [id] : [];
    });

    const count = num(choose.count) ?? (listed.length ? 1 : 0);

    if (count > from.length)
        ctx.issues.push(issue('MANUAL_CUSTOM_SKILL', path, 'warning'));

    return { count, from };
}

export function skills(
    raw: unknown,
    ctx: AdapterContext
): { fixed: string[]; choices: JsonRecord[] } {
    const fixed: string[] = [];

    const choices: JsonRecord[] = [];

    for (const [i, value] of array(raw).entries()) {
        const row = object(value);

        for (const [key, enabled] of Object.entries(row)) {
            if (enabled !== true) continue;

            const id = skillName(key);

            if (id) fixed.push(id);
            else
                ctx.issues.push(
                    issue(
                        'MANUAL_CUSTOM_SKILL',
                        `${ctx.path}.skillProficiencies[${i}].${key}`,
                        'warning'
                    )
                );
        }

        const { count, from } =
            row.any !== undefined
                ? { count: num(row.any), from: [...D20_SKILL_KEYS] }
                : skillChoice(
                      row.choose,
                      `${ctx.path}.skillProficiencies[${i}].choose`,
                      ctx
                  );

        if (count && from.length >= count)
            choices.push({
                id: `import-skills-${i}`,
                label: ctx.t('derived.choice.skills'),
                kind: 'skill',
                count,
                skills: from,
            });
    }

    return { fixed: [...new Set(fixed)], choices };
}

export function abilityChoices(
    raw: unknown,
    ctx: AdapterContext
): JsonRecord[] {
    const variants = array(raw);

    if (variants.length !== 1) {
        if (variants.length)
            ctx.issues.push(
                issue('MANUAL_ABILITY_VARIANTS', `${ctx.path}.ability`)
            );

        return [];
    }

    const row = object(variants[0]);

    const weighted = object(object(row.choose).weighted);

    const from = array(weighted.from)
        .map((v) => ABILITIES[str(v)])
        .filter(Boolean);

    const weights = array(weighted.weights);

    if (
        from.length >= 2 &&
        new Set(from).size === from.length &&
        weights.length === 2 &&
        [...weights].sort().join() === '1,2'
    )
        return [
            {
                id: 'ability-scores',
                label: ctx.t('derived.choice.abilityScores'),
                kind: 'abilityScore',
                count: 3,
                points: 3,
                abilities: from,
                maxPerAbility: 2,
                max: 20,
            },
        ];

    const choose = object(row.choose);

    const pool = array(choose.from)
        .map((v) => ABILITIES[str(v)])
        .filter(Boolean);

    const amount = num(choose.amount) ?? 1;

    const count = num(choose.count) ?? 1;

    if (
        Object.keys(row).length === 1 &&
        pool.length > 0 &&
        pool.length === array(choose.from).length &&
        new Set(pool).size === pool.length &&
        Number.isInteger(amount) &&
        Number.isInteger(count) &&
        amount >= 1 &&
        count >= 1 &&
        amount * count <= 4
    )
        return [
            {
                id: 'ability-scores',
                label: ctx.t('derived.choice.abilityScores'),
                kind: 'abilityScore',
                count: 1,
                points: amount * count,
                abilities: pool,
                maxPerAbility: amount,
                max: 20,
            },
        ];

    const fixed = Object.entries(row).filter(
        ([k, v]) =>
            ABILITIES[k] &&
            typeof v === 'number' &&
            Number.isInteger(v) &&
            v > 0 &&
            v <= 3
    );

    if (fixed.length && fixed.length === Object.keys(row).length)
        return fixed.map(([k, v]) => ({
            id: `import-asi-${k}`,
            label: ABILITIES[k],
            kind: 'abilityScore',
            count: v,
            points: v,
            abilities: [ABILITIES[k]],
            maxPerAbility: v,
            max: 20,
        }));

    ctx.issues.push(issue('MANUAL_ABILITY_RULE', `${ctx.path}.ability`));

    return [];
}

export function uidRef(
    uid: string,
    kind: string,
    path: (string | number)[],
    ctx: AdapterContext
): CompendiumRef {
    const [name, source] = uid.split('|');

    return { path, kind, name, source: source ?? '', edition: ctx.edition };
}
