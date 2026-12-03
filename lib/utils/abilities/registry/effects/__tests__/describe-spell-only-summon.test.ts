import { describe, expect, it } from 'vitest';

import { describeSpellOnly } from '../describe-spell-only';

import type { SpellEffect } from '@/lib/utils/spells/model/schema';

const run = (e: unknown) =>
    describeSpellOnly(
        e as Parameters<typeof describeSpellOnly>[0],
        () => [] as ReturnType<Parameters<typeof describeSpellOnly>[1]>
    )[0] as { key: string; params: Record<string, unknown> };

describe('transform describe', () => {
    it('form menu with temporary HP', () => {
        const r = run({
            kind: 'transform',
            options: ['a', 'b'],
            hpMode: 'tempHp',
            revertAtZero: true,
            duration: { rounds: 10 },
        } satisfies Partial<SpellEffect>);

        expect(r.key).toBe('summary.spellOnly.transform');
        expect(r.params).toMatchObject({
            hasMenu: 'yes',
            count: 2,
            tempHp: 'yes',
            perTarget: 'no',
        });
    });

    it('legacy pick keeps the old shape', () => {
        const r = run({
            kind: 'transform',
            pick: { creatureType: 'beast' },
            revertAtZero: true,
            duration: { rounds: 10 },
        });

        expect(r.params).toMatchObject({
            hasMenu: 'no',
            picks: 'yes',
            type: 'beast',
            capKind: 'targetLevel',
            tempHp: 'no',
        });
    });
});
