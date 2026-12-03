import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import type { AbilityEvent } from '@/types/abilities';

const fake = (extra: Record<string, unknown> = {}) =>
    ({ kind: 'fakeRoll', ...extra }) as never;

const passive = (
    effect: never,
    over: Record<string, unknown> = {},
    id = 'p1'
) =>
    resolved({
        id,
        trigger: { event: 'passive' },
        effects: [effect],
        ...over,
    } as never);

const attack = (attackKind: 'melee' | 'ranged'): AbilityEvent => ({
    type: 'attack',
    phase: 'before',
    actorId: 'a',
    targetId: 'e',
    attackKind,
});

describe('collectModifiers systemKind', () => {
    it('collects a passive system effect with owner and ability', () => {
        const ability = passive(fake(), { limits: { perTurn: 1 } });

        const a = makeParticipant({ id: 'a', abilities: [ability] });

        const r = collectModifiers([a], 'a', { systemKind: 'fakeRoll' });

        expect(r.entries).toHaveLength(1);

        expect(r.entries[0]).toMatchObject({
            ownerId: 'a',
            effect: { kind: 'fakeRoll' },
            ability: { key: ability.key, limits: { perTurn: 1 } },
        });
    });

    it('ignores other kinds', () => {
        const a = makeParticipant({ id: 'a', abilities: [passive(fake())] });

        expect(
            collectModifiers([a], 'a', { systemKind: 'other' }).entries
        ).toHaveLength(0);
    });

    it('aura of an owner is visible to an ally and not to an enemy', () => {
        const a = makeParticipant({
            id: 'a',
            abilities: [passive(fake({ target: 'allAllies' }))],
        });

        const b = makeParticipant({ id: 'b' });

        const e = makeParticipant({ id: 'e', side: ParticipantSide.ENEMY });

        const ps = [a, b, e];

        expect(
            collectModifiers(ps, 'b', { systemKind: 'fakeRoll' }).entries
        ).toHaveLength(1);

        expect(
            collectModifiers(ps, 'e', { systemKind: 'fakeRoll' }).entries
        ).toHaveLength(0);
    });

    it('evaluates the ability condition from query.event', () => {
        const a = makeParticipant({
            id: 'a',
            abilities: [
                passive(fake(), {
                    condition: { type: 'attackKind', kind: 'melee' },
                }),
            ],
        });

        const count = (event?: AbilityEvent) =>
            collectModifiers([a], 'a', { systemKind: 'fakeRoll', event })
                .entries.length;

        expect(count(attack('melee'))).toBe(1);

        expect(count(attack('ranged'))).toBe(0);

        expect(count()).toBe(0);
    });

    it('does not change stat queries', () => {
        const a = makeParticipant({
            id: 'a',
            abilities: [
                passive({
                    kind: 'modifyStat',
                    stat: 'attackBonus',
                    flat: 2,
                } as never),
            ],
        });

        const r = collectModifiers([a], 'a', { stat: 'attackBonus' });

        expect(r.flat).toBe(2);

        expect(r.entries).toHaveLength(1);

        expect(r.entries[0].ability).toBeUndefined();

        expect(r.entries[0].effect).toBeUndefined();
    });
});
