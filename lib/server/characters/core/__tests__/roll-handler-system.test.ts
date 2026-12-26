import { beforeEach, describe, expect, it, vi } from 'vitest';

import { rollForSheet } from '../roll-handler';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { makeT } from '@/lib/i18n/test/mock-t';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';

const writeCharacterLog = vi.fn();

const tx = { character: { updateMany: vi.fn(), update: vi.fn() } };

vi.mock('@/lib/db', () => ({
    prisma: { $transaction: (fn: (t: unknown) => unknown) => fn(tx) },
}));
vi.mock('@/lib/i18n/locale/request-locale', () => ({
    getRequestLocale: async () => 'en',
}));
vi.mock('@/lib/i18n/translate/translator', () => ({
    getTranslator: async () => makeT(),
}));

const loadBattleEffects = vi.fn();

vi.mock('@/lib/server/characters/battle-effects', () => ({
    loadBattleEffects: (...a: unknown[]) => loadBattleEffects(...a),
}));

const assertNotInActiveBattle = vi.fn();

vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: (...a: unknown[]) => assertNotInActiveBattle(...a),
}));

const lockCharacters = vi.fn();

vi.mock('@/lib/server/characters/lock', () => ({
    lockCharacters: (...a: unknown[]) => lockCharacters(...a),
}));
vi.mock('@/lib/server/characters/log', () => ({
    writeCharacterLog: (...a: unknown[]) => writeCharacterLog(...a),
}));
vi.mock('@/lib/server/characters/participant', () => ({
    buildCharacterParticipant: async () => ({
        participant: withWfrpState(createMockParticipant(), {
            fortune: 2,
            fate: 2,
        }),
    }),
}));

const PINNED_TEST_LOG = {
    label: 'gameTerms.characteristics.ws.label',
    rawRoll: 31,
    roll: 31,
    reversed: false,
    target: 45,
    sl: 0,
    outcome: 'success',
    auto: null,
    difficulty: 'hard',
    mode: 'normal',
};

const gate = (
    rules: unknown,
    characteristics: unknown = { base: { ws: 45 } }
) =>
    ({
        access: { userId: 'u', campaign: { rules, maxLevel: 20 } },
        character: { id: 'c', campaignId: 'camp', characteristics },
    }) as never;

const rejects = async (
    promise: Promise<unknown>,
    status: number,
    message: string
) => {
    await expect(promise).rejects.toMatchObject({ status, message });
};

describe('rollForSheet by rule system', () => {
    beforeEach(() => vi.clearAllMocks());

    it('d20 campaign rejects a test roll without logging', async () => {
        await rejects(
            rollForSheet(gate(DEFAULT_RULES), {
                kind: 'test',
                characteristic: 'ws',
                difficulty: 'challenging',
            }),
            400,
            API_ERRORS.ROLL_KIND_MISMATCH
        );
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('wfrp campaign rejects a check roll', async () => {
        await rejects(
            rollForSheet(gate(WFRP_RULES), {
                kind: 'check',
                ability: 'strength',
            }),
            400,
            API_ERRORS.ROLL_KIND_MISMATCH
        );
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('wfrp test logs TEST with target, sl and outcome', async () => {
        const result = await rollForSheet(gate(WFRP_RULES), {
            kind: 'test',
            characteristic: 'ws',
            difficulty: 'challenging',
        });

        expect(result).toMatchObject({ kind: 'system', data: { target: 45 } });

        const [, [entry]] = writeCharacterLog.mock.calls[0];

        expect(entry.kind).toBe(CharacterLogKind.TEST);
        expect(entry.data).toMatchObject({
            target: 45,
            sl: result.kind === 'system' ? result.data.sl : 0,
            outcome: expect.any(String),
            difficulty: 'challenging',
        });
    });

    it('pins the stored test log data keys and values', async () => {
        const rng = vi.spyOn(Math, 'random').mockReturnValue(0.3);

        const result = await rollForSheet(gate(WFRP_RULES), {
            kind: 'test',
            characteristic: 'ws',
            difficulty: 'hard',
        });

        rng.mockRestore();

        const [, [entry]] = writeCharacterLog.mock.calls[0];

        expect(entry.data).toEqual(PINNED_TEST_LOG);
        expect(result).toEqual({ kind: 'system', data: PINNED_TEST_LOG });
    });

    it('d20 check returns kind d20 and logs CHECK', async () => {
        const result = await rollForSheet(gate(DEFAULT_RULES), {
            kind: 'check',
            ability: 'strength',
        });

        expect(result.kind).toBe('check');
        expect(writeCharacterLog.mock.calls[0][1][0].kind).toBe(
            CharacterLogKind.CHECK
        );
    });

    describe('spending via extra', () => {
        const spend = (extra: unknown) =>
            rollForSheet(gate(WFRP_RULES), {
                kind: 'test',
                characteristic: 'ws',
                extra,
            } as never);

        const locked = (resources: unknown) =>
            lockCharacters.mockResolvedValue(new Map([['c', { resources }]]));

        it('a Fortune or Fate spend is refused during a battle check', async () => {
            locked({});
            await spend({ fortune: 'advantage' });
            expect(assertNotInActiveBattle).toHaveBeenCalledWith(
                'camp',
                ['c'],
                undefined,
                expect.anything()
            );

            assertNotInActiveBattle.mockClear();
            await spend({ fortune: 'notFail' });
            expect(assertNotInActiveBattle).toHaveBeenCalledTimes(1);
        });

        it('a plain test does not check the battle', async () => {
            await rollForSheet(gate(WFRP_RULES), {
                kind: 'test',
                characteristic: 'ws',
            });
            expect(assertNotInActiveBattle).not.toHaveBeenCalled();
        });

        it('Fortune changed under lock keeps the Fortune error', async () => {
            locked({ fortune: 1 });
            await rejects(
                spend({ fortune: 'advantage' }),
                409,
                WFRP_ERRORS.NO_FORTUNE
            );
            expect(tx.character.update).not.toHaveBeenCalled();
        });

        it('Fate changed under lock keeps the Fate error', async () => {
            locked({ fate: 1 });
            await rejects(
                spend({ fortune: 'notFail' }),
                409,
                WFRP_ERRORS.NO_FATE
            );
        });

        it('a malformed extra is a 400 before anything is read', async () => {
            await rejects(
                spend({ fortune: 'gold' }),
                400,
                API_ERRORS.ROLL_KIND_MISMATCH
            );
            expect(writeCharacterLog).not.toHaveBeenCalled();
        });
    });

    describe('battle effects', () => {
        const targetOf = async (rules: unknown) => {
            const result = await rollForSheet(gate(rules), {
                kind: 'test',
                characteristic: 'ws',
                difficulty: 'challenging',
            });

            return result.kind === 'system'
                ? (result.data.target as number)
                : -1;
        };

        const fatigued = (levels: number) => {
            const p = createMockParticipant();

            return applyWfrpConditionTo(p, {
                key: 'fatigued',
                levels,
                round: 1,
                sourceName: 'x',
            }).participant.battleData.activeEffects;
        };

        it('wfrp in battle: effects lower the target', async () => {
            loadBattleEffects.mockResolvedValue(null);

            const base = await targetOf(WFRP_RULES);

            loadBattleEffects.mockResolvedValue(fatigued(2));

            expect(await targetOf(WFRP_RULES)).toBe(base - 20);
        });

        it('wfrp out of battle: unchanged', async () => {
            loadBattleEffects.mockResolvedValue(null);

            expect(await targetOf(WFRP_RULES)).toBe(45);
        });

        it('dnd5e never looks up battle effects', async () => {
            await rollForSheet(gate(DEFAULT_RULES), {
                kind: 'check',
                ability: 'strength',
            });

            expect(loadBattleEffects).not.toHaveBeenCalled();
        });
    });
});
