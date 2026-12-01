import { describe, expect, it } from 'vitest';

import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { buildParticipantPatch } from '@/lib/utils/battle/store';
import {
    joinParticipant,
    splitParticipant,
} from '@/lib/utils/battle/store/split-participant';
import {
    hashJson,
    stableStringify,
} from '@/lib/utils/battle/store/stable-json';
import type { BattleParticipant } from '@/types/battle';

function richParticipant(): BattleParticipant {
    const base = createMockParticipant();

    return {
        ...base,
        basicInfo: {
            ...base.basicInfo,
            avatar: 'https://x/a.png',
            instanceNumber: 2,
        },
        combatStats: {
            ...base.combatStats,
            currentHp: 7,
            tempHp: 3,
            morale: -1,
            status: 'unconscious',
        },
        spellcasting: {
            spellcastingAbility: 'wisdom',
            spellSaveDC: 13,
            spellSlots: {
                '1': { max: 3, current: 1 },
                '2': { max: 2, current: 2 },
            },
            knownSpells: ['s1', 's2'],
        },
        battleData: {
            ...base.battleData,
            attacks: [
                {
                    name: 'Меч',
                    type: 'melee',
                    attackBonus: 5,
                    damageDice: '1d8+3',
                    damageType: 'slashing',
                },
            ],
            activeEffects: [{ id: 'e1', name: 'Отрута', duration: 2 } as never],
            abilityUsage: { 'skill:sk1:t0': { battle: 1, round: 1, turn: 0 } },
            pendingExtraActions: 1,
            extras: { critThreshold: 19 },
        } as BattleParticipant['battleData'],
        actionFlags: {
            hasUsedAction: true,
            hasUsedBonusAction: false,
            hasUsedReaction: true,
            hasExtraTurn: false,
        },
    };
}

describe('stableStringify', () => {
    it('не залежить від порядку ключів', () => {
        expect(stableStringify({ b: 1, a: { d: 2, c: 3 } })).toBe(
            stableStringify({ a: { c: 3, d: 2 }, b: 1 })
        );
        expect(hashJson({ b: 1, a: 2 })).toBe(hashJson({ a: 2, b: 1 }));
    });

    it('ігнорує undefined як JSON', () => {
        expect(stableStringify({ a: 1, b: undefined })).toBe(
            stableStringify({ a: 1 })
        );
    });
});

describe('splitParticipant / joinParticipant', () => {
    it('round-trip повертає того самого учасника', () => {
        const p = richParticipant();

        const stored = splitParticipant(p, { orderIndex: 3, isPending: false });

        expect(joinParticipant(stored, p.basicInfo.battleId)).toEqual(p);
    });

    it('лічильники вмінь — у state', () => {
        const stored = splitParticipant(richParticipant(), {
            orderIndex: 0,
            isPending: false,
        });

        expect(stored.state.abilityUsage).toEqual({
            'skill:sk1:t0': { battle: 1, round: 1, turn: 0 },
        });
        expect(stableStringify(stored.snapshot)).not.toContain('abilityUsage');
    });

    it('гарячі поля — у колонках', () => {
        const stored = splitParticipant(richParticipant(), {
            orderIndex: 3,
            isPending: true,
        });

        expect(stored.columns).toMatchObject({
            id: 'p1',
            orderIndex: 3,
            isPending: true,
            extraTurnOf: null,
            currentHp: 7,
            tempHp: 3,
            morale: -1,
            status: 'unconscious',
            initiative: 10,
            hasUsedAction: true,
            hasUsedReaction: true,
        });
    });

    it('поточні слоти і ефекти — у state, максимум слотів — у snapshot', () => {
        const stored = splitParticipant(richParticipant(), {
            orderIndex: 0,
            isPending: false,
        });

        expect(stored.state.spellSlotsCurrent).toEqual({ '1': 1, '2': 2 });
        expect(stored.state.activeEffects).toHaveLength(1);
        expect(stableStringify(stored.snapshot)).not.toContain('"current"');
        expect(stableStringify(stored.snapshot)).not.toContain(
            '"activeEffects"'
        );
    });

    it('зміна лише HP не змінює snapshotHash', () => {
        const p = richParticipant();

        const a = splitParticipant(p, { orderIndex: 0, isPending: false });

        const b = splitParticipant(
            { ...p, combatStats: { ...p.combatStats, currentHp: 1 } },
            { orderIndex: 0, isPending: false }
        );

        expect(b.snapshotHash).toBe(a.snapshotHash);
    });

    it('бафф AC змінює snapshotHash', () => {
        const p = richParticipant();

        const a = splitParticipant(p, { orderIndex: 0, isPending: false });

        const b = splitParticipant(
            {
                ...p,
                combatStats: {
                    ...p.combatStats,
                    armorClass: p.combatStats.armorClass + 2,
                },
            },
            { orderIndex: 0, isPending: false }
        );

        expect(b.snapshotHash).not.toBe(a.snapshotHash);
    });

    it('pendingScopedArtifactBonuses не зберігається', () => {
        const p = richParticipant();

        (
            p.battleData as unknown as Record<string, unknown>
        ).pendingScopedArtifactBonuses = [{}];

        const stored = splitParticipant(p, { orderIndex: 0, isPending: false });

        expect(stableStringify(stored.snapshot)).not.toContain(
            'pendingScopedArtifactBonuses'
        );
    });

    it('дробові HP/мораль/ініціатива округлюються — колонки INTEGER не мають падати', () => {
        const p = richParticipant();

        const stored = splitParticipant(
            {
                ...p,
                abilities: { ...p.abilities, initiative: 12.5 },
                combatStats: {
                    ...p.combatStats,
                    currentHp: 7.4,
                    tempHp: 0.6,
                    maxHp: 20.2,
                    morale: -0.7,
                },
            },
            { orderIndex: 0, isPending: false }
        );

        for (const key of [
            'currentHp',
            'tempHp',
            'maxHp',
            'morale',
            'initiative',
        ] as const) {
            expect(Number.isInteger(stored.columns[key])).toBe(true);
        }
    });
});

describe('ingredientStock', () => {
    const stock = {
        items: [
            {
                id: 'd1',
                key: 'diamond',
                name: 'Diamond',
                worthGp: 50,
                qty: 2,
                used: 0,
            },
        ],
        purseCp: 1000,
        usedCp: 0,
    };

    it('lives in state, not in the snapshot, and survives split/join', () => {
        const base = createMockParticipant();

        const p = {
            ...base,
            battleData: { ...base.battleData, ingredientStock: stock },
        };

        const stored = splitParticipant(p, { orderIndex: 0, isPending: false });

        expect(stored.state.ingredientStock).toEqual(stock);
        expect(JSON.stringify(stored.snapshot)).not.toContain(
            'ingredientStock'
        );
        expect(stored.snapshotHash).toBe(
            splitParticipant(base, { orderIndex: 0, isPending: false })
                .snapshotHash
        );
        expect(
            joinParticipant(stored, 'b1').battleData.ingredientStock
        ).toEqual(stock);
    });

    it('a spent item reaches the client as a patch, not a full participant', () => {
        const base = createMockParticipant();

        const before = {
            ...base,
            battleData: { ...base.battleData, ingredientStock: stock },
        };

        const used = { ...stock, items: [{ ...stock.items[0], used: 1 }] };

        const after = {
            ...before,
            battleData: { ...before.battleData, ingredientStock: used },
        };

        expect(buildParticipantPatch(before, after)).toEqual({
            id: base.basicInfo.id,
            battleData: { ingredientStock: used },
        });
    });
});

describe('ammo and reload live in state', () => {
    const archer = (): BattleParticipant => {
        const p = richParticipant();

        return {
            ...p,
            battleData: { ...p.battleData, ammo: { bow: 2 }, reload: {} },
        };
    };

    it('spending ammo keeps the snapshot hash and patches battleData only', () => {
        const before = archer();

        const after = {
            ...before,
            battleData: {
                ...before.battleData,
                ammo: { bow: 1 },
                reload: { bow: 2 },
            },
        };

        expect(
            splitParticipant(after, { orderIndex: 0, isPending: false })
                .snapshotHash
        ).toBe(
            splitParticipant(before, { orderIndex: 0, isPending: false })
                .snapshotHash
        );
        expect(buildParticipantPatch(before, after)).toEqual({
            id: before.basicInfo.id,
            battleData: { ammo: { bow: 1 }, reload: { bow: 2 } },
        });
    });

    it('round-trips through state', () => {
        const stored = splitParticipant(archer(), {
            orderIndex: 0,
            isPending: false,
        });

        expect(stored.state).toMatchObject({ ammo: { bow: 2 }, reload: {} });
        expect(
            joinParticipant(stored, archer().basicInfo.battleId).battleData
        ).toMatchObject({ ammo: { bow: 2 }, reload: {} });
    });
});

describe('moraleCap upgrade on read', () => {
    const place = { orderIndex: 0, isPending: false };

    it('moves a legacy abilities.moraleCap into combatStats', () => {
        const stored = splitParticipant(createMockParticipant(), place);

        const legacy = {
            ...stored,
            snapshot: {
                ...stored.snapshot,
                abilities: { ...(stored.snapshot.abilities as object), moraleCap: 0 },
            },
        };

        const joined = joinParticipant(legacy, 'b1');

        expect(joined.combatStats.moraleCap).toBe(0);
        expect(joined.abilities).not.toHaveProperty('moraleCap');
    });

    it('re-splitting the upgraded participant is idempotent', () => {
        const p = createMockParticipant();

        const withCap = {
            ...p,
            combatStats: { ...p.combatStats, moraleCap: 2 },
        };

        const first = splitParticipant(withCap, place);

        const second = splitParticipant(
            joinParticipant(first, p.basicInfo.battleId),
            place
        );

        expect(second.snapshotHash).toBe(first.snapshotHash);
        expect(first.snapshot.combatStats).toMatchObject({ moraleCap: 2 });
    });
});

describe('turn-restriction state (part 7b)', () => {
    const withState = (p: BattleParticipant): BattleParticipant => ({
        ...p,
        battleData: {
            ...p.battleData,
            forcedAction: { action: 'flee', sourceId: 'c' },
            restrictedActions: { only: ['attack1', 'dash'], left: 1 },
        },
    });

    it('survives split and join', () => {
        const place = { orderIndex: 0, isPending: false };

        const stored = splitParticipant(withState(createMockParticipant()), place);

        expect(stored.state.forcedAction).toEqual({
            action: 'flee',
            sourceId: 'c',
        });

        const joined = joinParticipant(stored, 'b1');

        expect(joined.battleData.forcedAction?.action).toBe('flee');
        expect(joined.battleData.restrictedActions).toEqual({
            only: ['attack1', 'dash'],
            left: 1,
        });
    });

    it('stores no keys when absent', () => {
        const stored = splitParticipant(createMockParticipant(), {
            orderIndex: 0,
            isPending: false,
        });

        expect('forcedAction' in stored.state).toBe(false);
        expect('restrictedActions' in stored.state).toBe(false);
    });
});
