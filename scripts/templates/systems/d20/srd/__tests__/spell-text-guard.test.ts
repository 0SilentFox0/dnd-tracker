import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { SpellRow } from '../lib/types';

import {
    MAX_DURATION_ROUNDS,
    ROUNDS_PER_DAY,
    ROUNDS_PER_HOUR,
    ROUNDS_PER_MINUTE,
} from '@/lib/constants/duration';

const spells: SpellRow[] = JSON.parse(
    readFileSync(
        join(process.cwd(), 'data/templates/srd-5.2/spells.json'),
        'utf8'
    )
);

/** What the text says and the data leaves out on purpose; a new loss in the same spell is a new line */
const NOT_ROLLED: Record<string, string> = {
    'acid-arrow: 2d4': 'half of the 4d4, so a dot of 50% of the roll',
    'conjure-elemental: 4d8': 'the aura rolls the full dice at every save',
    'control-water: 2d8': 'the whirlpool is left to the DM',
    'dimension-door: 4d6': 'the aim takes only a free cell',
    'earthquake: 12d6': 'a collapsing structure is left to the DM',
    'fire-shield: 2d8': 'thorns take a number: 9, the mean of 2d8',
    'geas: 5d10': 'only the DM knows when an order is broken',
    'meld-into-stone: 6d6': 'cast outside of battle',
    'teleport: 3d10': 'the mishap table is left to the DM',
    'web: 2d4': 'burning webs vanish, the fire itself is left to the DM',
    'wish: 1d10': 'the stress of a free-form wish is left to the DM',
};

const NO_HEALING: Record<string, string> = {
    'beacon-of-hope: healing': 'the healing of others is maximised',
    'chill-touch: healing': 'forbids healing',
};

const NO_CONDITION: Record<string, string> = {
    'antipathysympathy: Charmed': 'only antipathy is modelled',
    'astral-projection: Unconscious': 'the journey is left to the DM',
    'awaken: Charmed': 'cast outside of battle',
    'banishment: Incapacitated': 'the target is off the map',
    'behir_swallow: Prone': 'the engine drops the released prone',
    'find-steed: Incapacitated': 'speaks of the caster in the saddle',
    'freezing-sphere: Restrained': 'only for swimmers in frozen water',
    'hallow: Frightened': 'the extra effect is left to the DM',
    'harpy_luring-song: Incapacitated':
        'as markers: no action, bonus action or reaction',
    'imprisonment: Restrained, Unconscious': 'the target is off the map',
    'meld-into-stone: Prone': 'cast outside of battle',
    'power-word-heal: Charmed, Frightened, Paralyzed, Poisoned, Stunned, Prone':
        'ends the conditions',
    'prismatic-wall: Blinded, Restrained, Petrified':
        'only the first layer is modelled',
    'purple-worm_swallow: Prone': 'the engine drops the released prone',
    'remorhaz_swallow: Prone': 'the engine drops the released prone',
    'shambling-mound_engulf: Grappled': 'held inside instead of grappled',
    'symbol: Frightened, Incapacitated, Unconscious, Stunned':
        'only the death symbol is modelled',
    'tarrasque_swallow: Prone': 'the engine drops the released prone',
    'water-elemental_whelm: Grappled': 'held inside instead of grappled',
    'wind-walk: Stunned': 'the slow return to the body is left to the DM',
};

const OTHER_TIME: Record<string, string> = {
    'contact-other-plane: 14400 for 10': 'the broken mind heals on a long rest',
    'dispel-evil-and-good: 14400 for 10': 'who is sent home stays there',
    'telekinesis: 1 for 100': 'each use holds until the end of the next turn',
};

const slugOf = (s: SpellRow) => s.slug.replace('srd-2024_', '');

const textOf = (s: SpellRow) =>
    s.description.split(
        /Using a Higher-Level Spell Slot\.|Cantrip Upgrade\./
    )[0];

const mechanicsOf = ({ spellEffects, targeting }: SpellRow) => {
    const { filter: _who, ...aim } = targeting as { filter?: unknown };

    return [spellEffects, aim];
};

function walk(value: unknown, visit: (node: Record<string, unknown>) => void) {
    if (Array.isArray(value)) return value.forEach((v) => walk(v, visit));

    if (!value || typeof value !== 'object') return;

    visit(value as Record<string, unknown>);
    Object.values(value).forEach((v) => walk(v, visit));
}

const usesOwnRoll = (s: SpellRow) =>
    JSON.stringify(mechanicsOf(s)).includes('"spellRoll"');

function rolledBy(s: SpellRow): Set<string> {
    const mechanics = mechanicsOf(s);

    const rolled = new Set(JSON.stringify(mechanics).match(/\d+d\d+/g) ?? []);

    const add = (from: { dice?: unknown; dieSides?: unknown }) => {
        if (typeof from.dice === 'number' && from.dice > 0)
            rolled.add(`${from.dice}d${from.dieSides}`);
    };

    if (usesOwnRoll(s)) add(s);

    walk(mechanics, add);

    return rolled;
}

const diceInText = (s: SpellRow) =>
    [
        ...textOf(s).matchAll(
            /(\d+d\d+)(?=[^.;|]{0,60}?(?:damage|Hit Points))/gi
        ),
    ].map((m) => m[1]);

const conditionsInText = (s: SpellRow) =>
    [
        ...textOf(s).matchAll(
            /(?<!\b(?:if|that|while)\b[^.]{0,40})\b(?:has|have) the ((?:[A-Z][a-z]+(?:, or |, and |, | and | or )?)+) conditions?/g
        ),
    ].flatMap((m) => m[1].split(/, or |, and |, | and | or /));

const ROUNDS_IN: Record<string, number> = {
    round: 1,
    minute: ROUNDS_PER_MINUTE,
    hour: ROUNDS_PER_HOUR,
    day: ROUNDS_PER_DAY,
};

/** The longest effect against the duration of the text */
const timeOf = (s: SpellRow): string[] => {
    const [, count, unit] =
        /Duration: (?:Concentration, )?(?:up to )?(\d+) (round|minute|hour|day)/i.exec(
            s.description
        ) ?? [];

    const lasting: number[] = [];

    walk(mechanicsOf(s), ({ rounds }) => {
        if (typeof rounds === 'number') lasting.push(rounds);
    });

    if (!count || lasting.length === 0) return [];

    const text = Math.min(
        Number(count) * ROUNDS_IN[unit.toLowerCase()],
        MAX_DURATION_ROUNDS
    );

    const longest = Math.max(...lasting);

    return longest === text ? [] : [`${longest} for ${text}`];
};

const missing = (
    of: (s: SpellRow) => readonly string[],
    reasons: Record<string, string>
) => {
    const found = spells
        .filter((s) => of(s).length > 0)
        .map((s) => `${slugOf(s)}: ${[...new Set(of(s))].join(', ')}`);

    return {
        unexplained: found.filter((line) => !(line in reasons)),
        stale: Object.keys(reasons).filter((line) => !found.includes(line)),
    };
};

const NOTHING = { unexplained: [], stale: [] };

describe('a spell of the pack does what its text says', () => {
    it('every damage or healing die of the text is rolled', () => {
        const lost = (s: SpellRow) => {
            const rolled = rolledBy(s);

            return diceInText(s).filter((dice) => !rolled.has(dice));
        };

        expect(missing(lost, NOT_ROLLED)).toEqual(NOTHING);
    });

    it('an effect takes a share of the roll only where there is a roll', () => {
        expect(
            spells
                .filter(
                    (s) =>
                        usesOwnRoll(s) &&
                        !s.dice &&
                        !JSON.stringify(s.spellEffects).includes('"dice"')
                )
                .map(slugOf)
        ).toEqual([]);
    });

    it('who regains Hit Points by the text is healed', () => {
        const heals = (s: SpellRow) =>
            /"kind":"(?:heal|hot|summon)"|"heal":|percentDamageAsHealing/.test(
                JSON.stringify(
                    s.spellEffects.concat(mechanicsOf(s)[1] as never)
                )
            );

        const lost = (s: SpellRow) =>
            /regains? (?:all |a number of |\d)?[^.]*Hit Points/i.test(
                textOf(s)
            ) && !heals(s)
                ? ['healing']
                : [];

        expect(missing(lost, NO_HEALING)).toEqual(NOTHING);
    });

    it('a spell holds concentration exactly when its text says so', () => {
        expect(
            spells
                .filter((s) => s.description.includes(' · Duration: '))
                .filter(
                    (s) =>
                        s.concentration !==
                        s.description.includes(' · Duration: Concentration')
                )
                .map(slugOf)
        ).toEqual([]);
    });

    it('the longest effect lasts as long as the spell', () => {
        expect(missing(timeOf, OTHER_TIME)).toEqual(NOTHING);
    });

    it('every condition the text puts on somebody is applied', () => {
        const lost = (s: SpellRow) => {
            const data = JSON.stringify(mechanicsOf(s));

            return conditionsInText(s).filter(
                (c) => !data.includes(`"${c.toLowerCase()}"`)
            );
        };

        expect(missing(lost, NO_CONDITION)).toEqual(NOTHING);
    });
});
