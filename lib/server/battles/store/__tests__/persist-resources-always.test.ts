import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { persistCharacterResources } from '@/lib/server/battles/store/persist-resources';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

const hero = (pending?: { corruption: number }): BattleParticipant => {
    const p = createMockParticipant();

    const base = {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            id: 'pa',
            sourceId: 'ch-a',
            sourceType: 'character' as const,
        },
    };

    return pending ? withWfrpState(base, { pending }) : base;
};

const rules = (base: Ruleset, persistResources: boolean): Ruleset => ({
    ...base,
    outOfCombat: { ...base.outOfCombat, persistResources },
});

const run = async (
    r: Ruleset,
    p: BattleParticipant,
    resources: Record<string, unknown>
) => {
    const tx = {
        character: {
            update: vi.fn(async () => ({})),
        },
        characterLog: {
            createMany: vi.fn(async () => ({ count: 0 })),
            findMany: vi.fn(async () => []),
        },
        $queryRaw: vi.fn(async () => [
            { id: 'ch-a', resources, characteristics: null },
        ]),
    };

    const settled = await persistCharacterResources(
        tx as never,
        { campaignId: 'c1', battleId: 'b1', rules: r },
        [p]
    );

    return Object.assign(tx, { settled });
};

describe('persistCharacterResources: additions', () => {
    it('toggle off keeps the pending queue and nothing else', async () => {
        const before = { fortune: 3, hp: 4 };

        const tx = await run(
            rules(WFRP_RULES, false),
            hero({ corruption: 2 }),
            before
        );

        expect(tx.character.update).toHaveBeenCalledTimes(1);
        expect(tx.character.update).toHaveBeenCalledWith({
            where: { id: 'ch-a' },
            data: { resources: { ...before, wfrpPending: { corruption: 2 } } },
        });
        expect(tx.characterLog.createMany).not.toHaveBeenCalled();
        expect(tx.settled).toEqual({
            'ch-a': {
                system: { wfrpPending: { given: { corruption: 2 } } },
            },
        });
    });

    it('adds to the queue of the locked row, read once', async () => {
        const tx = await run(
            rules(WFRP_RULES, false),
            hero({ corruption: 2 }),
            {}
        );

        expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
        expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
            tx.character.update.mock.invocationCallOrder[0]
        );
    });

    it('toggle off without a queue writes nothing', async () => {
        const tx = await run(rules(WFRP_RULES, false), hero(), { fortune: 3 });

        expect(tx.character.update).not.toHaveBeenCalled();
        expect(tx.settled).toEqual({});
    });

    it('toggle on still writes the full result with the queue', async () => {
        const tx = await run(rules(WFRP_RULES, true), hero({ corruption: 2 }), {
            fortune: 3,
        });

        expect(tx.character.update).toHaveBeenCalledTimes(1);

        const data = (
            tx.character.update.mock.calls[0] as unknown as [
                { data: { resources: Record<string, unknown> } },
            ]
        )[0].data.resources;

        expect(data.wfrpPending).toEqual({ corruption: 2 });
        expect(data.fortune).toBe(3);
    });

    it('a system without additions behaves as before', async () => {
        const tx = await run(rules(DEFAULT_RULES, false), hero(), {});

        expect(tx.character.update).not.toHaveBeenCalled();
    });
});

describe('persistCharacterResources: a payment switched since the battle started', () => {
    const before = { hp: 12, slotsSpent: { '1': 1 } };

    const fought = (): BattleParticipant => {
        const p = hero();

        return {
            ...p,
            combatStats: { ...p.combatStats, currentHp: 7 },
            spellcasting: {
                ...p.spellcasting,
                spellSlots: { '1': { max: 4, current: 1 } },
            },
        };
    };

    const complete = async (payment: string | null) => {
        const tx = {
            character: { update: vi.fn(async (_: unknown) => ({})) },
            characterLog: {
                createMany: vi.fn(async () => ({ count: 0 })),
                findMany: vi.fn(async () => []),
            },
            $queryRaw: vi
                .fn()
                .mockResolvedValueOnce([
                    { id: 'ch-a', resources: before, characteristics: null },
                ])
                .mockResolvedValueOnce([{ payment, scale: null }]),
        };

        await persistCharacterResources(
            tx as never,
            {
                campaignId: 'c1',
                battleId: 'b1',
                rules: rules(DEFAULT_RULES, true),
            },
            [fought()]
        );

        return (
            tx.character.update.mock.calls[0][0] as {
                data: { resources: Record<string, unknown> };
            }
        ).data.resources;
    };

    it('writes health and keeps the magic marks of the sheet', async () => {
        const written = await complete('mana');

        expect(written.hp).toBe(7);
        expect(written.slotsSpent).toEqual(before.slotsSpent);
        expect(written.charges).toBeUndefined();
    });

    it('writes the slots of the battle when nothing was switched', async () => {
        const written = await complete(null);

        expect(written.hp).toBe(7);
        expect(written.slotsSpent).toEqual({ '1': 3 });
    });
});
