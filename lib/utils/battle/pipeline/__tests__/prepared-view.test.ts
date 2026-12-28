import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import { battleChannelName, battleDmChannelName } from '@/lib/pusher/channels';
import {
    context,
    goblin,
    hero,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { applyBattleDelta } from '@/lib/utils/battle/client/apply-delta';
import {
    redactDeltaForPlayers,
    toBattleResponse,
} from '@/lib/utils/battle/pipeline/battle-response';
import { preparedSceneForPlayer } from '@/lib/utils/battle/pipeline/prepared-view';
import { buildPusherMessages } from '@/lib/utils/battle/pipeline/pusher-messages';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { scaleRules } from '@/lib/utils/rules/__tests__/fixtures/scale-payment';
import type { ClientBattleDelta } from '@/types/api';

const { scene: active, meta } = context();

const prepared = { ...active, status: BattleStatus.PREPARED };

const delta = (
    status: BattleStatus,
    version = active.version + 1
): ClientBattleDelta => ({
    battleId: 'b1',
    version,
    scene: {
        status,
        round: 1,
        turnIndex: 0,
        pendingChoice: null,
        system: { key: 'd20', data: { marker: 'secret' } } as never,
        map: { cols: 4, rows: 4, background: null, opacity: 1 },
        mapRef: { mapId: 'secret-map', version: 1 },
        planHold: true,
    },
    upserted: [goblin],
    removed: ['secret-id'],
    order: ['gob'],
    pending: [goblin],
    setup: [{ id: 'secret-unit', type: 'unit', side: ParticipantSide.ENEMY }],
    log: [{ resultText: 'secret' } as never],
    knowledge: {},
});

const messages = (
    before: typeof active,
    after: typeof active,
    d: ClientBattleDelta
) => {
    const sent = buildPusherMessages({
        before,
        after,
        participants: [hero, goblin],
        rules: DEFAULT_RULES,
        delta: d,
    });

    return {
        pub: sent.find((m) => m.channel === battleChannelName('b1'))?.payload,
        dm: sent.find((m) => m.channel === battleDmChannelName('b1'))?.payload,
    };
};

const stubDelta = (version: number) => ({
    battleId: 'b1',
    version,
    scene: {
        status: 'prepared',
        round: 1,
        turnIndex: 0,
        pendingChoice: null,
    },
    upserted: [],
    removed: [],
    log: [],
});

describe('prepared battle for a player', () => {
    it('carries no text of a DM-only scale', () => {
        const sent = preparedSceneForPlayer(prepared, {
            name: 'x',
            rules: scaleRules('dm', { description: 'doom lore' }),
        });

        expect(JSON.stringify(sent.rules)).not.toContain('doom lore');
    });
});

describe('prepared battle deltas', () => {
    it('an edit of a prepared battle reaches players as a bare version step, the DM in full', () => {
        const full = delta(BattleStatus.PREPARED);

        const { pub, dm } = messages(prepared, prepared, full);

        expect(pub).toEqual({ ...stubDelta(3), redacted: true });
        expect(dm).toEqual(full);
    });

    it('a mutation reply to a player is the same stub', () => {
        expect(
            redactDeltaForPlayers(
                delta(BattleStatus.PREPARED),
                [hero, goblin],
                DEFAULT_RULES
            ).delta
        ).toEqual(stubDelta(3));
    });

    it("the player's cached stub accepts the version step without a refetch", () => {
        const cached = toBattleResponse(
            { meta },
            prepared,
            [],
            [],
            { mode: 'full', entries: [] },
            { isDM: false }
        );

        const { pub } = messages(
            prepared,
            prepared,
            delta(BattleStatus.PREPARED)
        );

        const next = applyBattleDelta(cached, pub as ClientBattleDelta);

        expect(next).toMatchObject({
            version: 3,
            status: 'prepared',
            participants: [],
            initiativeOrder: [],
            battleLog: [],
        });
        expect(next).not.toHaveProperty('map');
    });

    it.each([
        ['start', prepared, active],
        ['reset of an active battle', active, prepared],
        [
            'reset of a completed battle',
            { ...active, status: BattleStatus.COMPLETED },
            prepared,
        ],
    ])(
        '%s: players refetch the scene, the DM gets the delta',
        (_n, before, after) => {
            const full = delta(after.status);

            const { pub, dm } = messages(before, after, full);

            expect(pub).toEqual({
                battleId: 'b1',
                version: 3,
                refetch: true,
                redacted: true,
            });
            expect(dm).toEqual(full);
        }
    );
});
