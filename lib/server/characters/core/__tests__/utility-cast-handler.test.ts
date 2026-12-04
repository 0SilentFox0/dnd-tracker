import { beforeEach, describe, expect, it, vi } from 'vitest';

import { castUtilityFor } from '../utility-cast-handler';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/character-log';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { D20_DAMAGE_MODEL } from '@/systems/d20/rules/damage-model';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';

const spellFindFirst = vi.fn();

const tx = { character: { update: vi.fn() } };

vi.mock('@/lib/db', () => ({
    prisma: {
        spell: { findFirst: (...a: unknown[]) => spellFindFirst(...a) },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));

const writeCharacterLog = vi.fn();

vi.mock('@/lib/server/characters/log', () => ({
    writeCharacterLog: (...a: unknown[]) => writeCharacterLog(...a),
}));

const assertNotInActiveBattle = vi.fn();

vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: (...a: unknown[]) => assertNotInActiveBattle(...a),
}));

const lockCharacters = vi.fn();

vi.mock('@/lib/server/characters/lock', () => ({
    lockCharacters: (...a: unknown[]) => lockCharacters(...a),
}));

const built = vi.fn();

vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: async () => ({ participant: built() }),
}));

const row = (over: Record<string, unknown> = {}) => ({
    id: 's1',
    name: 'Light',
    level: 1,
    groupId: null,
    icon: null,
    fx: null,
    ingredients: null,
    componentFlags: null,
    executionMode: 'utility',
    ...over,
});

const caster = (slots: Record<string, number> = { '1': 2 }) => {
    const p = createMockParticipant();

    return {
        ...p,
        abilities: { ...p.abilities, damageModel: D20_DAMAGE_MODEL },
        spellcasting: {
            ...p.spellcasting,
            knownSpells: ['s1'],
            spellSlots: Object.fromEntries(
                Object.entries(slots).map(([k, c]) => [k, { max: 3, current: c }])
            ),
        },
    };
};

const rulesOf = (persist: boolean) => ({
    ...DEFAULT_RULES,
    outOfCombat: { ...DEFAULT_RULES.outOfCombat, persistResources: persist },
});

const gate = (rules: unknown = rulesOf(true), isDM = false) =>
    ({
        access: { userId: 'u', isDM, campaign: { rules, maxLevel: 20 } },
        character: { id: 'c', campaignId: 'camp', resources: {} },
    }) as never;

describe('castUtilityFor', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        assertNotInActiveBattle.mockResolvedValue(undefined);
        spellFindFirst.mockResolvedValue(row());
        built.mockReturnValue(caster());
        lockCharacters.mockResolvedValue(
            new Map([['c', { resources: { slotsSpent: { '1': 1 } } }]])
        );
    });

    it('spends a slot, persists it and logs spell_cast', async () => {
        const res = await castUtilityFor(gate(), { spellId: 's1' });

        const call = tx.character.update.mock.calls[0][0];

        expect(call.data.resources.slotsSpent).toEqual({ '1': 2 });
        expect(res.resources.slotsSpent).toEqual({ '1': 2 });
        expect(writeCharacterLog.mock.calls[0][1][0]).toMatchObject({
            kind: CharacterLogKind.SPELL_CAST,
            data: { spellId: 's1', castLevel: 1, spent: '1' },
        });
    });

    it('a cantrip spends nothing', async () => {
        spellFindFirst.mockResolvedValue(row({ level: 0 }));

        await castUtilityFor(gate(), { spellId: 's1' });

        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).toHaveBeenCalledTimes(1);
    });

    it('a ritual of a ritual spell spends nothing', async () => {
        spellFindFirst.mockResolvedValue(row({ ritual: true }));

        await castUtilityFor(gate(), { spellId: 's1', ritual: true });

        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog.mock.calls[0][1][0].data.ritual).toBe(true);
    });

    it('rejects a ritual of a non-ritual spell', async () => {
        await expect(
            castUtilityFor(gate(), { spellId: 's1', ritual: true })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_NOT_RITUAL,
        });
    });

    it('409 with no free slot and leaves resources untouched', async () => {
        built.mockReturnValue(caster({ '1': 0 }));

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.OOC_CAST_NO_SLOT,
        });
        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('persistResources off: logs without touching resources', async () => {
        const res = await castUtilityFor(gate(rulesOf(false)), {
            spellId: 's1',
        });

        expect(tx.character.update).not.toHaveBeenCalled();
        expect(res.resources).toEqual({ slotsSpent: { '1': 1 } });
        expect(writeCharacterLog).toHaveBeenCalledTimes(1);
        expect(writeCharacterLog.mock.calls[0][1][0].data).not.toHaveProperty(
            'spent'
        );
    });

    it('rejects a non-utility spell', async () => {
        spellFindFirst.mockResolvedValue(row({ executionMode: 'native' }));

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_NOT_UTILITY,
        });
    });

    it('rejects a spell the character does not know', async () => {
        built.mockReturnValue({
            ...caster(),
            spellcasting: { ...caster().spellcasting, knownSpells: [] },
        });

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_UNKNOWN_SPELL,
        });
    });

    it('409 during an active battle', async () => {
        assertNotInActiveBattle.mockRejectedValue(
            Object.assign(new Error('x'), { status: 409 })
        );

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({ status: 409 });
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('a DM casts for the character', async () => {
        await expect(
            castUtilityFor(gate(rulesOf(true), true), { spellId: 's1' })
        ).resolves.toBeDefined();
    });

    it('upcast with no slot of that level is 409 and changes nothing', async () => {
        await expect(
            castUtilityFor(gate(), { spellId: 's1', castLevel: 3 })
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.OOC_CAST_NO_SLOT,
        });
        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('logs the level actually paid for an upcast', async () => {
        built.mockReturnValue(caster({ '1': 2, '2': 1 }));
        lockCharacters.mockResolvedValue(
            new Map([['c', { resources: { slotsSpent: {} } }]])
        );

        await castUtilityFor(gate(), { spellId: 's1', castLevel: 2 });

        expect(writeCharacterLog.mock.calls[0][1][0].data).toMatchObject({
            castLevel: 2,
            spent: '2',
        });
    });

    it('409 when the locked row shows the slot already spent', async () => {
        lockCharacters.mockResolvedValue(
            new Map([['c', { resources: { slotsSpent: { '1': 3 } } }]])
        );

        await expect(
            castUtilityFor(gate(), { spellId: 's1' })
        ).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.OOC_CAST_NO_SLOT,
        });
        expect(tx.character.update).not.toHaveBeenCalled();
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('a tested system logs the test result', async () => {
        built.mockImplementation(() => {
            const p = withWfrpState(createMockParticipant(), {
                fortune: 2,
                fate: 2,
            });

            return {
                ...p,
                spellcasting: { ...p.spellcasting, knownSpells: ['s1'] },
            };
        });
        spellFindFirst.mockResolvedValue(
            row({
                level: 0,
                casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
            })
        );

        await castUtilityFor(gate({ ...WFRP_RULES }), { spellId: 's1' });

        expect(
            writeCharacterLog.mock.calls[0][1][0].data.test
        ).toMatchObject({ success: expect.any(Boolean) });
    });
});
