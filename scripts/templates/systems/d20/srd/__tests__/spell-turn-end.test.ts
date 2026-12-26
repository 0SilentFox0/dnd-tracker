import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { SpellRow } from '../lib/types';

const spells: SpellRow[] = JSON.parse(
    readFileSync(
        join(process.cwd(), 'data/templates/srd-5.2/spells.json'),
        'utf8'
    )
);

type Zone = { onTurnStart?: unknown; onTurnEnd?: unknown };

const zoneOf = (s: SpellRow) => (s.targeting as { zone?: Zone }).zone;

const bySlug = (slug: string) =>
    spells.find((s) => s.slug === `srd-2024_${slug}`)!;

describe('timing and repeated saves as the text says', () => {
    it('a zone that catches who ends a turn inside does not fire at turn start', () => {
        const wrong = spells
            .filter((s) =>
                /ends? (?:its|it) turn (?:there|in the)/.test(s.description)
            )
            .filter((s) => zoneOf(s)?.onTurnStart)
            .map((s) => s.slug);

        expect(wrong).toEqual([]);
    });

    it('Ray of Enfeeblement is saved against again at each turn end and cuts every damage roll', () => {
        const [effect] = bySlug('ray-of-enfeeblement').spellEffects as {
            kind: string;
            saveEnds?: unknown;
            modifiers?: { kind: string; filter?: unknown }[];
        }[];

        expect(effect.saveEnds).toEqual({ ability: 'constitution' });
        expect(effect.modifiers).toContainEqual(
            expect.objectContaining({
                kind: 'damageBonus',
                filter: { kind: 'all' },
            })
        );
    });
});
