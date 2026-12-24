import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    redactDeltaForPlayers,
    toBattleResponse,
} from '@/lib/utils/battle/pipeline/battle-response';
import { buildClientDelta } from '@/lib/utils/battle/pipeline/client-delta';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { MORALE } from '@/systems/morale/rules/participant-ext';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 1,
    turnIndex: 0,
    version: 1,
    eventSeq: 0,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const metaOf = (rules: Ruleset) => ({
    name: 'Battle',
    description: null,
    setup: [],
    friendlyFire: false,
    rules,
    critChoiceByDm: false,
    map: null,
    createdAt: new Date(0),
});

const foe = (value: number): BattleParticipant =>
    MORALE.with(makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY }), {
        cap: 3,
        value,
    });

const sceneFor = (view: { isDM: boolean; userId?: string }) =>
    toBattleResponse(
        { meta: metaOf(DEFAULT_RULES) },
        scene,
        [foe(2)],
        [],
        { mode: 'append', entries: [] },
        view
    ).initiativeOrder[0];

const deltaOf = (rules: Ruleset, before: BattleParticipant) =>
    buildClientDelta({
        before: {
            scene,
            meta: metaOf(rules),
            participants: [before],
            pending: [],
        },
        after: { ...scene, version: 2 },
        participants: [foe(2)],
        pending: [],
        stored: [foe(2)],
        fullIds: [],
        log: [],
    });

const slot = (entry: object) => ({
    key: 'd20',
    data: { ext: { morale: entry } },
});

describe('the copy of the value in responses, for tabs opened before the release', () => {
    it('the DM scene carries the value in both places', () => {
        const seen = sceneFor({ isDM: true });

        expect(seen.combatStats).toMatchObject({ morale: 2 });
        expect(seen.battleData.system).toEqual(slot({ cap: 3, value: 2 }));
    });

    it('a player gets neither for an enemy', () => {
        const seen = sceneFor({ isDM: false, userId: 'u1' });

        expect(seen.combatStats).toMatchObject({ morale: 0 });
        expect(seen.battleData.system).toEqual(slot({ cap: 3 }));
    });

    it('a delta patches both places', () => {
        expect(deltaOf(DEFAULT_RULES, foe(1)).patched).toEqual([
            {
                id: 'foe',
                combatStats: { morale: 2 },
                battleData: { system: slot({ cap: 3, value: 2 }) },
            },
        ]);
    });

    it('the delta of a player keeps the value out', () => {
        const { delta } = redactDeltaForPlayers(
            deltaOf(DEFAULT_RULES, foe(1)),
            [foe(2)],
            DEFAULT_RULES
        );

        expect(JSON.stringify(delta)).not.toContain('"value"');
        expect(JSON.stringify(delta)).not.toContain('"morale":2');
    });

    it('a system without the module gets no copy', () => {
        const before = foe(1);

        const [patch] =
            deltaOf(WFRP_RULES, {
                ...before,
                combatStats: { ...before.combatStats, currentHp: 1 },
            }).patched ?? [];

        expect(patch.combatStats).toHaveProperty('currentHp');
        expect(patch.combatStats).not.toHaveProperty('morale');
    });
});
