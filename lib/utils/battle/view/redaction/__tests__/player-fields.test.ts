import { describe, expect, it } from 'vitest';

import {
    everyAttack,
    everyDeltaSceneField,
    everyEffect,
    everyMapField,
    everyMapStateDeltaField,
    everyParticipant,
} from '@/lib/utils/battle/__tests__/fixtures/every-field';
import { redactDeltaForPlayers } from '@/lib/utils/battle/pipeline/battle-response';
import {
    type FieldRules,
    projectFields,
} from '@/lib/utils/battle/view/redaction/field-rules';
import {
    MAP_STATE_DELTA_FIELDS,
    MAP_STATE_FIELDS,
} from '@/lib/utils/battle/view/redaction/player-fields';
import { playerMap } from '@/lib/utils/battle/view/redaction/player-map';
import {
    redactParticipantsForViewer,
    redactPatchesForViewer,
} from '@/lib/utils/battle/view/redaction/redact-participants';
import { PLAYER_VIEWER } from '@/lib/utils/battle/view/redaction/visibility';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ClientBattleDelta } from '@/types/api';
import type { BattleParticipant } from '@/types/battle';

/** Stands for a field somebody adds later without deciding what players see */
const NEW = { brandNew: 'secret' };

const slot = { key: 'd20', data: { hp: 1 } };

const known = everyParticipant({
    abilities: slot,
    battle: slot,
}) as BattleParticipant;

const withNewFields = {
    ...NEW,
    basicInfo: { ...known.basicInfo, ...NEW },
    abilities: { ...known.abilities, ...NEW },
    combatStats: { ...known.combatStats, ...NEW },
    spellcasting: { ...known.spellcasting, ...NEW },
    actionFlags: { ...known.actionFlags, ...NEW },
    battleData: {
        ...known.battleData,
        ...NEW,
        attacks: [{ ...everyAttack, ...NEW }],
        activeEffects: [
            {
                ...everyEffect,
                ...NEW,
                granted: { ...everyEffect.granted, ...NEW },
                grantedAttacks: [{ ...everyAttack, ...NEW }],
                weaponOverride: { ...everyEffect.weaponOverride, ...NEW },
            },
        ],
        resolvedAbilities: known.battleData.resolvedAbilities?.map((a) => ({
            ...a,
            ...NEW,
        })),
    },
} as BattleParticipant;

const deltaOf = (extra: object): ClientBattleDelta => ({
    battleId: 'b1',
    version: 2,
    scene: { ...everyDeltaSceneField },
    upserted: [],
    removed: [],
    log: [],
    ...extra,
});

const STRANGER = {
    sight: {
        visible: null,
        mode: 'off' as const,
        hiddenIds: new Set<string>(),
        seesCell: null,
    },
    participants: [],
    dmUserIds: null,
    userId: null,
};

const toPlayer = (delta: ClientBattleDelta) =>
    redactDeltaForPlayers(delta, [known], DEFAULT_RULES);

describe('a field without a rule never reaches a player', () => {
    it('participant and every section of it', () => {
        const out = redactParticipantsForViewer(
            PLAYER_VIEWER,
            [withNewFields],
            DEFAULT_RULES
        );

        expect(JSON.stringify(withNewFields)).toContain('brandNew');
        expect(JSON.stringify(out)).not.toContain('brandNew');
    });

    it('patch and every section of it', () => {
        const out = redactPatchesForViewer(
            PLAYER_VIEWER,
            [{ id: 'foe', ...withNewFields }],
            [known],
            DEFAULT_RULES
        );

        expect(out[0]).toMatchObject({ id: 'foe', basicInfo: { name: 'Foe' } });
        expect(JSON.stringify(out)).not.toContain('brandNew');
    });

    it('a patch of new fields only becomes empty', () => {
        const out = redactPatchesForViewer(
            PLAYER_VIEWER,
            [{ id: 'foe', battleData: NEW } as never],
            [known],
            DEFAULT_RULES
        );

        expect(out).toEqual([{ id: 'foe' }]);
    });

    it('map and its state', () => {
        expect(
            playerMap({ ...everyMapField, ...NEW }, STRANGER)
        ).not.toHaveProperty('brandNew');
        expect(
            projectFields(
                { removedEdges: [], doors: {}, ...NEW },
                MAP_STATE_FIELDS
            )
        ).toEqual({});
    });

    it.each([
        ['delta', NEW],
        ['scene', { scene: { ...everyDeltaSceneField, ...NEW } }],
        [
            'scene.map',
            {
                scene: {
                    ...everyDeltaSceneField,
                    map: { ...everyMapField, ...NEW },
                },
            },
        ],
        [
            'scene.mapState',
            {
                scene: {
                    ...everyDeltaSceneField,
                    mapState: { ...everyMapStateDeltaField, ...NEW },
                },
            },
        ],
    ])('%s, and the DM gets a full twin', (_name, extra) => {
        const { delta, changed } = toPlayer(deltaOf(extra));

        expect(changed).toBe(true);
        expect(JSON.stringify(delta)).not.toContain('brandNew');
        expect(delta.scene.round).toBe(2);
    });
});

describe('projectFields', () => {
    it('returns the same object when everything is public', () => {
        const { fog } = everyMapStateDeltaField;

        const stateDelta = { fog };

        expect(projectFields(stateDelta, MAP_STATE_DELTA_FIELDS)).toBe(
            stateDelta
        );

        const {
            startZones: _zones,
            drawnStartZones: _drawn,
            ...open
        } = everyMapField;

        expect(playerMap(open, STRANGER)).toBe(open);
    });

    it('swaps a non-public value for its stand-in in the same place', () => {
        const out = projectFields({ a: 1, b: 2, c: 3 }, new Set(['a', 'c']), {
            b: 9,
        });

        expect(Object.entries(out)).toEqual([
            ['a', 1],
            ['b', 9],
            ['c', 3],
        ]);
    });

    it('a rule map that misses a field does not compile', () => {
        // @ts-expect-error `b` has no rule
        const rules: FieldRules<{ a: number; b?: number }> = { a: 'public' };

        expect(rules).toBeDefined();
    });
});

it('a null plan hides nothing and needs no DM twin', () => {
    const delta = deltaOf({
        plan: null,
        scene: { status: 'active', round: 1, turnIndex: 0 },
    });

    expect(toPlayer(delta)).toEqual({ delta, changed: false });
});
