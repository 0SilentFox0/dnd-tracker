import { describe, expect, it } from 'vitest';

import {
    at,
    casterOf,
    contextOf,
    D20,
    fallen,
    far,
    foe,
    FOG,
    MAP,
    near,
    type Over,
    withEffect,
} from './fog-fixtures';

import { participant } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import { toReserve } from '@/lib/utils/battle/participant/reserve';
import { toBattleResponse } from '@/lib/utils/battle/pipeline/battle-response';
import { unseenPlaceReason } from '@/lib/utils/battle/validation/unseen-place';
import { unseenTargetIds } from '@/lib/utils/battle/validation/unseen-targets';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleParticipant } from '@/types/battle';

const OFF = { ...FOG, mode: 'off' as const };

const VEIL = { effects: [{ type: 'invisible', value: 0 }] } as never;

const ally = at(participant('mate', { controlledBy: 'dm' }), 25);

const offMap = (p: BattleParticipant, state: object) =>
    withEffect(p, { offMap: state } as never);

describe.each([
    ['d20', D20],
    ['wfrp', WFRP_RULES],
])('%s: an enemy the client knows to be in the fog', (_name, rules) => {
    const hero = at(casterOf(rules), 1);

    /** What the server refuses and what the client blocks, for the same battle */
    const verdicts = (party: BattleParticipant[], over: Over = {}) => {
        const ctx = contextOf(rules, party, over);

        const scene = toBattleResponse(
            { meta: ctx.meta },
            ctx.scene,
            party,
            [],
            { mode: 'full', entries: [] },
            { isDM: ctx.isDM, userId: ctx.userId }
        );

        const [caster] = scene.initiativeOrder;

        return {
            server: [...unseenTargetIds(ctx, party, party[0])],
            client: scene.initiativeOrder
                .filter((p) =>
                    unseenPlaceReason(
                        {
                            ...scene,
                            participants: scene.initiativeOrder,
                            isDM: !!scene.isDM,
                        },
                        caster,
                        p
                    )
                )
                .map((p) => p.basicInfo.id),
        };
    };

    it('is exactly the one the server refuses', () => {
        expect(verdicts([hero, near, far, ally])).toEqual({
            server: ['far'],
            client: ['far'],
        });
    });

    it.each<[string, BattleParticipant[], Over]>([
        ['the DM', [hero, near, far], { isDM: true }],
        ['no map', [hero, near, far], { map: null }],
        ['the fog is off', [hero, far], { fog: OFF }],
        ['nobody is placed yet', [casterOf(rules), foe('far')], {}],
        ['a creature in reserve', [hero, toReserve(foe('far'))], {}],
        ['a banished creature', [hero, offMap(far, { mode: 'banish' })], {}],
        [
            'the host of a swallowed hero',
            [offMap(hero, { mode: 'engulfed', hostId: 'far' }), far],
            {},
        ],
    ])('nobody: %s', (_case, party, over) => {
        expect(verdicts(party, over)).toEqual({ server: [], client: [] });
    });

    it.each<[string, BattleParticipant[], Over]>([
        ['a map mode', [hero, near, far], { map: mazeMap({}, 30, 10) }],
        [
            'the dark',
            [hero, near, far],
            { fog: OFF, map: { ...MAP, ambientLight: 'darkness' } },
        ],
    ])('is hidden by %s too', (_case, party, over) => {
        expect(verdicts(party, over)).toEqual({ server: ['far'], client: ['far'] });
    });

    it('one hidden by invisibility alone is refused by neither', () => {
        expect(
            verdicts([hero, withEffect(near, VEIL), far], { fog: OFF })
        ).toEqual({ server: [], client: [] });
    });

    it('the client cannot tell an invisible one that also stands in the dark', () => {
        expect(
            verdicts([hero, near, withEffect(far, VEIL)], {
                fog: OFF,
                map: { ...MAP, ambientLight: 'darkness' },
            })
        ).toEqual({ server: ['far'], client: [] });
    });

    it('a body in the fog is not said to be hidden: a body in sight has no position either', () => {
        expect(verdicts([hero, fallen(near), fallen(far)])).toEqual({
            server: ['far'],
            client: [],
        });
    });
});
