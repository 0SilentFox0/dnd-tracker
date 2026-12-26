import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { applyBattleDelta } from '@/lib/utils/battle/client/apply-delta';
import {
    redactDeltaForPlayers,
    toBattleResponse,
} from '@/lib/utils/battle/pipeline/battle-response';
import { buildClientDelta } from '@/lib/utils/battle/pipeline/client-delta';
import { buildPusherMessages } from '@/lib/utils/battle/pipeline/pusher-messages';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';
import type {
    BattleMapConfig,
    SpellZoneRuntime,
    TerrainCell,
} from '@/types/battle/grid';

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 1,
    turnIndex: 0,
    version: 3,
    eventSeq: 4,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const at = (
    id: string,
    x: number,
    controlledBy: string,
    side: ParticipantSide = ParticipantSide.ALLY
): BattleParticipant => {
    const p = createMockParticipant();

    return {
        ...p,
        basicInfo: { ...p.basicInfo, id, controlledBy, side },
        battleData: { ...p.battleData, position: { x, y: 2 } },
    };
};

const hero = (x: number) => at('hero', x, 'u-player');

const lich = at('lich', 18, 'dm', ParticipantSide.ENEMY);

const fire: TerrainCell = {
    kind: 'hazard',
    label: 'Pit of fire',
    damage: { dice: '1d6', type: 'fire' },
};

const zone = (casterId: string): SpellZoneRuntime => ({
    casterId,
    spellId: 's',
    spellName: 'Wall of Fire',
    side: 'all',
    triggers: {},
});

const mapOf = (
    terrain: Record<string, TerrainCell>,
    spellZones?: Record<string, SpellZoneRuntime>
): BattleMapConfig => ({
    cols: 20,
    rows: 5,
    background: null,
    opacity: 1,
    terrain,
    ...(spellZones && { spellZones }),
});

const metaOf = (map: BattleMapConfig, mode: 'off' | 'vision' = 'vision') => ({
    name: 'Battle',
    description: null,
    setup: [],
    friendlyFire: true,
    rules: DEFAULT_RULES,
    critChoiceByDm: false,
    map,
    mapState: {
        removedEdges: [],
        doors: {},
        fog: { mode, revealed: [], visionRadius: 3 },
    },
    createdAt: new Date(0),
});

const get = (
    map: BattleMapConfig,
    ps: BattleParticipant[],
    view: { isDM?: boolean; userId?: string } = { userId: 'u-player' },
    {
        version = 3,
        mode,
        dmUserIds,
    }: { version?: number; mode?: 'off'; dmUserIds?: string[] } = {}
) =>
    toBattleResponse(
        { meta: { ...metaOf(map, mode), dmUserIds } },
        { ...scene, version },
        ps,
        [],
        { mode: 'full', entries: [] },
        view
    );

function step(
    before: { map: BattleMapConfig; ps: BattleParticipant[] },
    after: { map: BattleMapConfig; ps: BattleParticipant[] }
) {
    const meta = metaOf(before.map);

    const next = { ...scene, version: 4 };

    const delta = buildClientDelta({
        before: { scene, meta, participants: before.ps, pending: [] },
        after: next,
        participants: after.ps,
        pending: [],
        stored: after.ps,
        fullIds: [],
        log: [],
        map: after.map,
    });

    const fog = {
        before: {
            map: before.map,
            fog: meta.mapState.fog,
            dmUserIds: null,
            cellFeet: 5,
        },
        after: {
            map: after.map,
            fog: meta.mapState.fog,
            dmUserIds: null,
            cellFeet: 5,
        },
        beforeParticipants: before.ps,
    };

    return { delta, fog, next };
}

const near = '2:2';

const far = '15:2';

describe('hazards behind the fog', () => {
    const both = mapOf({ [near]: fire, [far]: fire });

    it('GET: a player gets only the hazards somebody of the party sees', () => {
        const mine = get(both, [hero(1), lich]);

        expect(mine.map?.terrain).toEqual({ [near]: fire });
        expect(JSON.stringify(mine.map)).not.toContain(far);

        const mate = at('mate', 14, 'u-mate');

        expect(get(both, [hero(1), mate]).map).toEqual(both);
    });

    it('GET: the DM and a battle without fog keep them all', () => {
        expect(get(both, [hero(1)], { isDM: true }).map).toEqual(both);
        expect(get(both, [hero(1)], undefined, { mode: 'off' }).map).toEqual(
            both
        );
    });

    it('GET: what shapes sight and movement stays, the danger does not', () => {
        const map = mapOf({
            [far]: { ...fire, blocksSight: true, difficult: true },
        });

        expect(get(map, [hero(1)]).map?.terrain).toEqual({
            [far]: { kind: 'feature', blocksSight: true, difficult: true },
        });
    });

    it('GET: the zone of a hidden caster goes with its cells, the zone of a hero stays', () => {
        const map = mapOf(
            {
                [far]: { ...fire, zoneId: 'theirs' },
                '16:2': { ...fire, zoneId: 'own' },
            },
            { theirs: zone('lich'), own: zone('hero') }
        );

        const shown = get(map, [hero(1), lich]).map;

        expect(Object.keys(shown?.terrain ?? {})).toEqual(['16:2']);
        expect(Object.keys(shown?.spellZones ?? {})).toEqual(['own']);
    });

    it("GET: the zone of the DM's own hero is a hidden one", () => {
        const map = mapOf(
            { [far]: { ...fire, zoneId: 'theirs' } },
            { theirs: zone('boss') }
        );

        const boss = at('boss', 18, 'dm-user', ParticipantSide.ENEMY);

        const shown = get(map, [hero(1), boss], undefined, {
            dmUserIds: ['dm-user'],
        }).map;

        expect(shown?.terrain).toBeUndefined();
        expect(shown?.spellZones).toBeUndefined();
    });

    it('delta: a hazard the DM adds out of sight reaches the DM only', () => {
        const ps = [hero(1), lich];

        const { delta, fog, next } = step(
            { map: mapOf({ [near]: fire }), ps },
            { map: both, ps }
        );

        const [pub, dm] = buildPusherMessages({
            before: scene,
            after: next,
            participants: ps,
            rules: DEFAULT_RULES,
            delta,
            fog,
        }).map((m) => m.payload as ClientBattleDelta);

        expect(JSON.stringify(pub.scene)).not.toContain(far);
        expect(pub.redacted).toBe(true);
        expect(dm.scene.terrain?.set?.[0].keys).toEqual([far]);
    });

    it.each([
        ['walks up to a hazard', 1, 14],
        ['walks away from it', 14, 1],
        ['stays', 1, 1],
    ])(
        'delta: the cached scene equals a fresh one when the hero %s',
        (_, from, to) => {
            const map = mapOf(
                { [near]: fire, [far]: { ...fire, zoneId: 'theirs' } },
                { theirs: zone('lich') }
            );

            const before = { map, ps: [hero(from), lich] };

            const after = { map, ps: [hero(to), lich] };

            const { delta, fog } = step(before, after);

            const { delta: mine } = redactDeltaForPlayers(
                delta,
                after.ps,
                DEFAULT_RULES,
                {
                    userId: 'u-player',
                    isDM: false,
                    readOnly: true,
                    canSeeEnemyHp: false,
                },
                fog
            );

            const cached = applyBattleDelta(
                get(before.map, before.ps),
                JSON.parse(JSON.stringify(mine))
            );

            expect(cached).not.toBe('refetch');
            expect(cached).toHaveProperty(
                'map',
                get(after.map, after.ps, undefined, { version: 4 }).map
            );
        }
    );

    it('delta: a whole new map is sent without the hidden hazards', () => {
        const ps = [hero(1)];

        const { delta, fog } = step(
            { map: mapOf({}), ps },
            { map: { ...both, opacity: 0.5 }, ps }
        );

        const { delta: mine } = redactDeltaForPlayers(
            delta,
            ps,
            DEFAULT_RULES,
            undefined,
            fog
        );

        expect(delta.scene.map?.terrain).toEqual(both.terrain);
        expect(mine.scene.map?.terrain).toEqual({ [near]: fire });
    });
});
