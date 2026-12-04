import { beforeEach, describe, expect, it, vi } from 'vitest';

import { commitSpellTravel, prepareSpellTravel } from '../utility-cast-travel';

import { API_ERRORS } from '@/lib/constants/api-errors';

const knownDestination = vi.fn();

vi.mock('@/lib/server/world/travel-destinations', () => ({
    knownDestination: (...a: unknown[]) => knownDestination(...a),
}));

const activePlayerHeroes = vi.fn();

const readPositions = vi.fn();

const commitTravel = vi.fn();

vi.mock('@/lib/server/world/travel-store', () => ({
    activePlayerHeroes: (...a: unknown[]) => activePlayerHeroes(...a),
    readPositions: (...a: unknown[]) => readPositions(...a),
    commitTravel: (...a: unknown[]) => commitTravel(...a),
}));

const publishWorldChanged = vi.fn();

vi.mock('@/lib/server/world/world-events', () => ({
    publishWorldChanged: (...a: unknown[]) => publishWorldChanged(...a),
}));

const assertNotInActiveBattle = vi.fn();

vi.mock('@/lib/server/characters/battle-lock', () => ({
    assertNotInActiveBattle: (...a: unknown[]) => assertNotInActiveBattle(...a),
}));

const gate = (isDM = false) =>
    ({
        access: { userId: 'u', isDM },
        character: { id: 'c', campaignId: 'camp' },
    }) as never;

const def = { effects: [{ kind: 'worldTravel', companions: 1 }] } as never;

const target = {
    dest: { id: 'map2', revealRadius: 0.1, width: 100, height: 100 },
    marker: { id: 'm1', name: 'Keep', x: 0.4, y: 0.6 },
};

const pos = (mapId: string) => ({ characterId: 'x', mapId, x: 0, y: 0 });

describe('prepareSpellTravel', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        knownDestination.mockResolvedValue(target);
        activePlayerHeroes.mockImplementation(
            async (_c: string, w: { id: { in: string[] } }) =>
                w.id.in.map((id) => ({ id }))
        );
        readPositions.mockResolvedValue(new Map());
        assertNotInActiveBattle.mockResolvedValue(undefined);
    });

    it('ignores spells without worldTravel', async () => {
        await expect(
            prepareSpellTravel(gate(), { effects: [] } as never, undefined)
        ).resolves.toBeUndefined();
    });

    it('422 when no destination is given', async () => {
        await expect(
            prepareSpellTravel(gate(), def, undefined)
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_TRAVEL_REQUIRED,
        });
    });

    it('422 for a marker the caster does not know', async () => {
        knownDestination.mockResolvedValue(null);

        await expect(
            prepareSpellTravel(gate(), def, { markerId: 'fog' })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_BAD_DESTINATION,
        });
    });

    it('passes the viewer scope to the destination lookup', async () => {
        await prepareSpellTravel(gate(true), def, { markerId: 'm1' });

        expect(knownDestination).toHaveBeenCalledWith(
            'camp',
            'c',
            { userId: 'u', isDM: true },
            'm1'
        );
    });

    it('422 when there are more companions than the spell allows', async () => {
        await expect(
            prepareSpellTravel(gate(), def, {
                markerId: 'm1',
                companionIds: ['a', 'b'],
            })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_BAD_TARGETS,
        });
    });

    it('422 for a companion who is not an active hero', async () => {
        activePlayerHeroes.mockResolvedValue([{ id: 'c' }]);

        await expect(
            prepareSpellTravel(gate(), def, {
                markerId: 'm1',
                companionIds: ['a'],
            })
        ).rejects.toMatchObject({ status: 422 });
    });

    it('422 for a companion on another world map than the caster', async () => {
        readPositions.mockResolvedValue(
            new Map([
                ['c', pos('map1')],
                ['a', pos('map9')],
            ])
        );

        await expect(
            prepareSpellTravel(gate(), def, {
                markerId: 'm1',
                companionIds: ['a'],
            })
        ).rejects.toMatchObject({
            status: 422,
            message: API_ERRORS.OOC_CAST_BAD_TARGETS,
        });
    });

    it('409 when a traveller is in an active battle', async () => {
        assertNotInActiveBattle.mockRejectedValue(
            Object.assign(new Error('x'), { status: 409 })
        );

        await expect(
            prepareSpellTravel(gate(), def, {
                markerId: 'm1',
                companionIds: ['a'],
            })
        ).rejects.toMatchObject({ status: 409 });
        expect(assertNotInActiveBattle).toHaveBeenCalledWith('camp', [
            'c',
            'a',
        ]);
    });
});

describe('commitSpellTravel', () => {
    it('teleports the party to the marker without a clock tick', async () => {
        const positions = new Map();

        await commitSpellTravel(
            {
                campaignId: 'camp',
                ids: ['c', 'a'],
                positions,
                ...target,
            } as never,
            'u'
        );

        const call = commitTravel.mock.calls[0][0];

        expect(call).toMatchObject({
            kind: 'teleport',
            toMarkerId: 'm1',
            rest: 'none',
            dest: target.dest,
        });
        expect(call.plan.moves.map((m: { to: unknown }) => m.to)).toEqual([
            { x: 0.4, y: 0.6 },
            { x: 0.4, y: 0.6 },
        ]);
        expect(call.plan.reveals).toEqual([
            { characterId: 'c', shape: { t: 'p', x: 0.4, y: 0.6 } },
            { characterId: 'a', shape: { t: 'p', x: 0.4, y: 0.6 } },
        ]);
        expect(publishWorldChanged).toHaveBeenCalledWith('camp', 'map2');
    });
});
