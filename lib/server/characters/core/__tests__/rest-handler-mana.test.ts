import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { CharacterLogKind } from '@/lib/constants/characters/log';
import { ContentError } from '@/lib/server/content/errors';
import { sessionCharges } from '@/lib/utils/characters/resources/rest';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import { SCALE_COLORS, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';

const writeCharacterLog = vi.fn();

const assertNotInActiveBattle = vi.fn();

const write = vi.fn(async (..._: unknown[]) => 1);

const findMany = vi.fn();

const queryRaw = vi.fn(async (): Promise<unknown[]> => []);

const advanceGameClock = vi.fn(async (..._: unknown[]) => 480);

const tick = vi.fn();

const tx = { $queryRaw: queryRaw, $executeRaw: write };

vi.mock('@/lib/db', () => ({
    prisma: {
        character: { findMany },
        $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    },
}));
vi.mock('@/lib/server/campaigns/game-clock', () => ({
    advanceGameClock: (...a: unknown[]) => advanceGameClock(...a),
    publishGameClock: vi.fn(),
    tickGameClock: (...a: unknown[]) => tick(...a),
    restMinutesOf: (kind: string) => (kind === 'long' ? 480 : 0),
}));
vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: (...a: unknown[]) => assertNotInActiveBattle(...a),
}));
vi.mock('@/lib/server/campaigns/lock', () => ({
    lockCampaignRow: vi.fn(),
}));
vi.mock('@/lib/server/characters/payment-guard', () => ({
    assertSamePayment: vi.fn(),
}));
vi.mock('@/lib/server/characters/log', () => ({
    writeCharacterLog: (...a: unknown[]) => writeCharacterLog(...a),
}));

const { restParty } = await import('../rest-handler');

const { assertSamePayment } = await import(
    '@/lib/server/characters/payment-guard'
);

const { applyWorldRest } = await import('@/lib/server/world/travel/rest');

const scale = ScaleSchema.parse({
    id: 'strain',
    name: 'Strain',
    enabled: true,
    color: SCALE_COLORS[0],
    appliesTo: 'all',
    min: 0,
    max: 5,
    start: 0,
    visibleTo: 'allies',
    keep: 'always',
    recovery: [{ on: 'longRest', to: 'start' }],
    fear: false,
    thresholds: [],
});

const rules = {
    ...WFRP_RULES,
    scales: { list: [scale] },
    magicLayers: { ...MAGIC_LAYERS_DEFAULTS, payment: 'mana' as const },
    outOfCombat: { ...WFRP_RULES.outOfCombat, persistResources: true },
};

const access = (r: unknown = rules) =>
    ({ userId: 'u', campaign: { id: 'camp', rules: r } }) as never;

const stored = {
    hp: 3,
    fortune: 1,
    sessionUsed: { luck: 1 },
    scales: { strain: 3 },
    charges: {
        'pool:magic:mana': { used: 20, rest: 'long' },
        'feat:once': { used: 1, rest: 'long' },
    },
};

const rest = (kind: 'short' | 'long' | 'close', r?: unknown) =>
    restParty(access(r), { kind, characterIds: ['c1'] });

const locked = (over: object = {}) => ({
    id: 'c1',
    resources: stored,
    experience: 0,
    characteristics: {},
    sheetEffects: [],
    ...over,
});

describe('the rest of a base that has none, with mana', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        findMany.mockResolvedValue([
            { id: 'c1', classes: [], resources: stored, characteristics: {} },
        ]);
        queryRaw.mockResolvedValue([locked()]);
    });

    it('returns mana and the long rest scale, nothing else', async () => {
        const out = await rest('long');

        const { charges, scales, ...kept } = out.characters[0].resources;

        expect(charges).toEqual({ 'feat:once': { used: 1, rest: 'long' } });
        expect(scales).toEqual({ strain: 0 });
        expect(kept).toEqual({
            hp: 3,
            fortune: 1,
            sessionUsed: { luck: 1 },
        });
        expect(advanceGameClock).toHaveBeenCalledWith(tx, 'camp', 480);
        expect(writeCharacterLog.mock.calls[0][1]).toEqual([
            expect.objectContaining({ kind: CharacterLogKind.LONG_REST }),
        ]);
    });

    it('a new session returns other charges and leaves mana to a rest', async () => {
        const out = await restParty(access(), {
            kind: 'session',
            characterIds: ['c1'],
        });

        expect(out.characters[0].resources.charges).toEqual({
            'pool:magic:mana': stored.charges['pool:magic:mana'],
        });
    });

    it('leaves a dead hero and a denied one without mana', async () => {
        queryRaw.mockResolvedValue([
            locked({ resources: { ...stored, dead: true } }),
        ]);

        const dead = await rest('long');

        expect(dead.characters[0].resources.charges).toEqual(stored.charges);

        queryRaw.mockResolvedValue([
            locked({
                sheetEffects: [
                    {
                        id: 'e',
                        spellId: 's',
                        name: 'Curse',
                        casterId: 'x',
                        casterName: 'X',
                        modifiers: [{ kind: 'flag', flag: 'noRestBenefit' }],
                        expiresAt: 100000,
                    },
                ],
            }),
        ]);

        const denied = await rest('long');

        expect(denied.characters[0].resources.charges).toEqual(stored.charges);
    });

    it.each(['short', 'close'] as const)('refuses %s', async (kind) => {
        await expect(rest(kind)).rejects.toMatchObject({
            status: 409,
            message: API_ERRORS.REST_KIND_UNSUPPORTED,
        });
    });

    it.each([
        ['no mana', { ...rules, magicLayers: MAGIC_LAYERS_DEFAULTS }],
        [
            'an empty start',
            {
                ...rules,
                magicLayers: {
                    ...rules.magicLayers,
                    recovery: {
                        ...rules.magicLayers.recovery,
                        start: 'empty' as const,
                    },
                },
            },
        ],
    ])('refuses a long rest with %s', async (_, r) => {
        await expect(rest('long', r)).rejects.toMatchObject({
            message: API_ERRORS.REST_KIND_UNSUPPORTED,
        });
    });

    it('409 when the campaign has switched the payment, nothing is written', async () => {
        vi.mocked(assertSamePayment).mockRejectedValueOnce(
            new ContentError(API_ERRORS.MAGIC_POOL_CHANGED, 409)
        );

        await expect(rest('long')).rejects.toMatchObject({
            message: API_ERRORS.MAGIC_POOL_CHANGED,
        });
        expect(write).not.toHaveBeenCalled();
        expect(writeCharacterLog).not.toHaveBeenCalled();
    });

    it('writes nothing for a hero in a battle', async () => {
        assertNotInActiveBattle.mockRejectedValueOnce(
            new ContentError(API_ERRORS.CHARACTER_IN_BATTLE, 409)
        );

        await expect(rest('long')).rejects.toMatchObject({
            message: API_ERRORS.CHARACTER_IN_BATTLE,
        });
        expect(write).not.toHaveBeenCalled();
    });

    it('a new session does not give mana back', () => {
        expect(sessionCharges(stored as never).charges).toEqual({
            'pool:magic:mana': { used: 20, rest: 'long' },
        });
    });

    it('a long rest of a journey rests, a short one only moves the clock', async () => {
        expect(await applyWorldRest(access(), 'long', ['c1'])).toEqual({
            applied: true,
        });
        expect(await applyWorldRest(access(), 'short', ['c1'])).toEqual({
            applied: false,
        });
        expect(tick).toHaveBeenCalledWith('camp', 0, rules);
    });
});
