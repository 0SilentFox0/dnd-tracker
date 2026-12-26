import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    everyDeltaSceneField,
    type EveryField,
    everyMapField,
    everyMapStateField,
    everyParticipant,
} from '@/lib/utils/battle/__tests__/fixtures/every-field';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { withoutPosition } from '@/lib/utils/battle/fog/place';
import {
    redactDeltaForPlayers,
    toBattleResponse,
} from '@/lib/utils/battle/pipeline/battle-response';
import type { DeltaFog } from '@/lib/utils/battle/pipeline/fog-filter';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { withoutPlace } from '@/lib/utils/battle/view/redaction/redact-participants';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipantPatch, ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

const SYSTEMS = {
    dnd5e: {
        rules: parseRules({ system: { key: 'dnd5e' } }),
        slots: {
            abilities: { key: 'd20', data: { ext: { morale: { v: 3 } } } },
            battle: { key: 'd20', data: { ext: { lair: { x: 1 } } } },
        },
    },
    homm: {
        rules: DEFAULT_RULES,
        slots: {
            abilities: { key: 'd20', data: { hp: 1, ext: { morale: 1 } } },
            battle: { key: 'd20', data: { ext: { morale: { cap: 2 } } } },
        },
    },
    wfrp: {
        rules: parseRules({ system: { key: 'wfrp' } }),
        slots: {
            abilities: {
                key: 'wfrp',
                data: {
                    characteristics: { base: { ws: 55 }, move: 5 },
                    stats: {
                        sb: 4,
                        tb: 3,
                        ag: 2,
                        ap: { head: 3 },
                        size: 'large',
                    },
                },
            },
            battle: {
                key: 'wfrp',
                data: { fortune: 3, sin: 2, conditionTests: ['bleeding'] },
            },
        },
    },
};

type SystemName = keyof typeof SYSTEMS;

const names = Object.keys(SYSTEMS) as SystemName[];

const foeOf = (name: SystemName) =>
    everyParticipant(SYSTEMS[name].slots) as BattleParticipant;

const hero = createMockParticipant({
    basicInfo: {
        ...createMockParticipant().basicInfo,
        id: 'hero',
        controlledBy: 'u1',
    },
});

const wire = <T>(value: T): T => JSON.parse(JSON.stringify(value));

const playerScene = (name: SystemName, extra: object = {}) => {
    const scene: BattleSceneState = {
        id: 'b1',
        campaignId: 'c1',
        status: 'active',
        round: 2,
        turnIndex: 1,
        version: 3,
        eventSeq: 4,
        pendingChoice: null,
        startedAt: new Date(0),
        turnStartedAt: new Date(1),
        completedAt: null,
        sceneState: { key: 'any', data: { momentum: 'ally' } },
        ...extra,
    };

    return wire(
        toBattleResponse(
            {
                meta: {
                    name: 'Battle',
                    description: 'text',
                    setup: [
                        { id: 'x', type: 'unit', side: ParticipantSide.ENEMY },
                    ],
                    friendlyFire: true,
                    rules: SYSTEMS[name].rules,
                    critChoiceByDm: false,
                    map: everyMapField,
                    mapState: everyMapStateField,
                    mapRef: undefined,
                    audio: null,
                    plan: { triggers: [], state: { fired: {}, pending: [] } },
                    turnTimerSeconds: 60,
                    createdAt: new Date(0),
                },
            },
            scene,
            [hero, foeOf(name)],
            [foeOf(name)],
            { mode: 'append', entries: [], cancelledFrom: 2 },
            { isDM: false, userId: 'u1' }
        )
    );
};

const everyDelta = (foe: BattleParticipant): EveryField<ClientBattleDelta> => ({
    battleId: 'b1',
    version: 4,
    scene: everyDeltaSceneField,
    upserted: [foe],
    patched: [{ id: 'foe', ...foe }],
    removed: ['gone'],
    order: ['hero', 'foe'],
    pending: [foe],
    setup: [{ id: 'x', type: 'unit', side: ParticipantSide.ENEMY }],
    log: [],
    cancelledFrom: 2,
    knowledge: {},
    plan: { triggers: [], state: { fired: {}, pending: [] } },
    planState: { fired: {}, pending: [] },
    redacted: true,
    personal: ['u1'],
});

const playerDelta = (name: SystemName, fog?: DeltaFog) =>
    wire(
        redactDeltaForPlayers(
            everyDelta(foeOf(name)),
            [hero, foeOf(name)],
            SYSTEMS[name].rules,
            undefined,
            fog
        ).delta
    );

const slotsOf = (
    p: BattleParticipant | BattleParticipantPatch | undefined
) => ({
    abilities: p?.abilities?.system,
    battle: p?.battleData?.system,
});

/** The snapshots were recorded before the projection moved to allowlists: they are what players saw then */
describe('what a player gets from fully filled objects', () => {
    it('an enemy: the same in the scene, the reserve queue and the delta', () => {
        const { initiativeOrder, pendingSummons } = playerScene('dnd5e');

        const {
            upserted: [foe],
            pending,
        } = playerDelta('dnd5e');

        expect(foe).toMatchSnapshot();

        // who waits to enter has no place on the map, and in the scene the fixture is banished
        const unplaced = withoutPosition(foe);

        expect(pending).toEqual([unplaced]);
        expect(pendingSummons).toEqual([unplaced]);
        // nor is the aura told around a place nobody sees
        expect(initiativeOrder[1]).toEqual(withoutPlace(foe));
    });

    it('a patch of an enemy', () => {
        expect(playerDelta('dnd5e').patched).toMatchSnapshot();
    });

    it('the fields of the scene', () => {
        const {
            rules: _rules,
            initiativeOrder: _order,
            pendingSummons: _pending,
            ...scene
        } = playerScene('dnd5e');

        expect(scene).toMatchSnapshot();
    });

    it('the fields of the delta', () => {
        const ctx = { map: everyMapField, dmUserIds: null, cellFeet: 5 };

        const {
            upserted: _upserted,
            patched: _patched,
            pending: _pending,
            setup: _setup,
            ...delta
        } = playerDelta('dnd5e', {
            before: ctx,
            after: {
                ...ctx,
                doors: everyDeltaSceneField.mapState?.doors as never,
            },
            beforeParticipants: [hero, foeOf('dnd5e')],
        });

        expect(delta).toMatchSnapshot();
    });

    it.each(names)('system slots: %s', (name) => {
        expect({
            scene: slotsOf(playerScene(name).initiativeOrder[1]),
            patched: slotsOf(playerDelta(name).patched?.[0]),
        }).toMatchSnapshot();
    });

    it('outside the slots the projection does not depend on the system', () => {
        const [dnd5e, ...rest] = names.map((name) => {
            const p = playerScene(name).initiativeOrder[1];

            delete p.abilities.system;
            delete p.battleData.system;

            return p;
        });

        for (const p of rest) expect(p).toEqual(dnd5e);
    });
});
