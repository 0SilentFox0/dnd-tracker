import { describe, expect, it } from 'vitest';

import { makeParticipant as bareParticipant, resolved } from './fixtures';

import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { courageIn, withCourage } from '@/lib/test/courage';
import type { AbilityEvent } from '@/types/abilities';

const makeParticipant = (opts: Parameters<typeof bareParticipant>[0]) =>
    withCourage(bareParticipant(opts), 0);

const trig = (extra: object) =>
    ({ event: 'spellCast', phase: 'after', role: 'caster', ...extra }) as never;

const cast = (over: object) =>
    ({
        type: 'spellCast',
        phase: 'after',
        actorId: 'c',
        targetIds: ['t'],
        spellId: 'fireball',
        school: 'chaos',
        level: 3,
        ...over,
    }) as AbilityEvent;

describe('spellCast filters', () => {
    it.each([
        [{ spellIds: ['fireball'] }, {}, true],
        [{ spellIds: ['fireball'] }, { spellId: 'ice' }, false],
        [{ school: 'chaos' }, {}, true],
        [{ school: 'chaos' }, { school: 'light' }, false],
        [{ spellLevels: [1, 2] }, {}, false],
        [{ spellLevels: [3] }, {}, true],
        [{}, { spellId: undefined, school: undefined, level: undefined }, true],
    ])('filter %o on %o fires=%s', (filter, over, fires) => {
        const caster = makeParticipant({
            id: 'c',
            abilities: [
                resolved({
                    trigger: trig(filter),
                    effects: [
                        {
                            kind: 'changeScale',
                            scale: 'courage',
                            op: 'add',
                            amount: 1,
                        },
                    ],
                }),
            ],
        });

        const r = runAbilities(
            [caster, makeParticipant({ id: 't' })],
            cast(over),
            { rules: DEFAULT_RULES, round: 1, rng: () => 0 }
        );

        expect(
            courageIn(r.participants.find((p) => p.basicInfo.id === 'c')) === 1
        ).toBe(fires);
    });

    it('schema accepts filters and rejects empty lists', () => {
        const base = {
            id: 'a',
            name: 'x',
            effects: [{ kind: 'note', text: 'x' }],
        };

        expect(
            AbilitySchema.safeParse({
                ...base,
                trigger: trig({
                    spellIds: ['a'],
                    school: 'chaos',
                    spellLevels: [1],
                }),
            }).success
        ).toBe(true);
        expect(
            AbilitySchema.safeParse({
                ...base,
                trigger: trig({ spellIds: [] }),
            }).success
        ).toBe(false);
    });
});
