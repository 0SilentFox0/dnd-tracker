import { describe, expect, it } from 'vitest';

import { CombatStatus } from '@/lib/constants/battle';
import {
    makeEffect,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { syncMapAuras } from '@/lib/utils/abilities/engine/effects/map-auras';
import { CheckSchema } from '@/lib/utils/abilities/schema/effects/effects';
import { placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { processTurnStart } from '@/lib/utils/battle/turn/start/enter-source-turn';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import { runTurnStartAbilities } from '@/lib/utils/battle/turn/start/mechanic-turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const map = testMap();

const courage = resolved(
    {
        trigger: { event: 'turnStart' },
        condition: {
            type: 'scaleAtLeast',
            who: 'self',
            scale: 'courage',
            value: 1,
        },
        rolls: 'player',
        effects: [
            CheckSchema.parse({
                kind: 'check',
                scale: 'courage',
                dice: '1d10',
                bonus: { formula: 'scale_courage' },
                atLeast: 11,
                success: [{ kind: 'extraTurn' }],
            }),
        ],
    },
    { type: 'mechanic', id: 'courage' }
);

const banner = (id = 'banner') =>
    resolved(
        {
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'scale',
                    scale: 'courage',
                    flat: 1,
                    target: 'nearbyAllies',
                },
            ],
        },
        { id }
    );

const scaled = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        scales: { courage: { value: 0, min: -3, max: 3 } },
    },
});

const hero = (x: number, abilities = [courage]) =>
    scaled(placed('hero', { at: { x, y: 1 }, abilities }));

const carrier = (x: number, id = 'carrier') =>
    placed(id, { at: { x, y: 1 }, abilities: [banner()] });

const ctx = { round: 2, rng: () => 0.5, rules: DEFAULT_RULES, map };

const turn = (ps: BattleParticipant[]) =>
    processTurnStart(ps[0], 2, ps, () => 0.5, map, DEFAULT_RULES);

const bonusOf = (p: BattleParticipant) => {
    const check = p.battleData.pendingChecks?.[0];

    return check && check.kind !== 'strike' ? check.bonus : undefined;
};

describe('a turn check reads the auras of today', () => {
    it('who came into an aura rolls with it', () => {
        const stale = syncMapAuras([hero(1), carrier(9)], map);

        const moved = [stale[0], carrier(2)];

        expect(bonusOf(turn(moved).participant)).toBe(1);
    });

    it('who left it does not roll', () => {
        const stale = syncMapAuras([hero(1), carrier(2)], map);

        const gone = [stale[0], carrier(9)];

        expect(bonusOf(turn(gone).participant)).toBeUndefined();
    });

    it('a dead carrier gives nothing', () => {
        const [a, b] = syncMapAuras([hero(1), carrier(2)], map);

        const dead = {
            ...b,
            combatStats: { ...b.combatStats, status: CombatStatus.DEAD },
        };

        expect(bonusOf(turn([a, dead]).participant)).toBeUndefined();
    });

    it('places a newcomer with an aura beside whoever summoned it', () => {
        const reinforcement = carrier(2);

        const newcomer: BattleParticipant = {
            ...reinforcement,
            battleData: {
                ...reinforcement.battleData,
                position: undefined,
                summonedBy: 'hero',
            },
        };

        expect(bonusOf(turn([hero(1), newcomer]).participant)).toBe(1);
    });

    it('the first turn of the battle counts the carrier beside', () => {
        const first = fireFirstTurnMechanics([hero(1), carrier(2)], {
            ...ctx,
            round: 1,
        });

        expect(bonusOf(first.participants[0])).toBe(1);
    });

    it('counts two equal auras once', () => {
        const r = turn([hero(3), carrier(2), carrier(4, 'second')]);

        expect(bonusOf(r.participant)).toBe(1);
    });

    it('asks once a round: coming in mid-turn changes nothing', () => {
        const away = turn([hero(1), carrier(9)]);

        const again = runTurnStartAbilities(
            [away.participant, carrier(2)],
            'hero',
            ctx
        );

        expect(bonusOf(again.participants[0])).toBeUndefined();
    });

    it("runs the mechanic after everyone's abilities, also those listed later", () => {
        const rally = resolved({
            id: 'rally',
            trigger: { event: 'turnStart' },
            effects: [
                {
                    kind: 'modifyStat',
                    stat: 'scale',
                    scale: 'courage',
                    flat: 2,
                    target: 'self',
                    duration: { rounds: 1 },
                },
            ],
        });

        const r = turn([hero(1, [courage, rally])]);

        expect(bonusOf(r.participant)).toBe(2);
    });

    it('does not sync auras for who has no turn mechanic', () => {
        const ps = [hero(1, []), carrier(2)];

        expect(runTurnStartAbilities(ps, 'hero', ctx).participants).toEqual(ps);
    });
});

describe('a berserk turn played by the loop before the check', () => {
    const berserkCarrier = (x: number): BattleParticipant => {
        const p = carrier(x);

        return {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('rage', {
                        effects: [{ type: 'berserk', value: 0 }],
                    }),
                ],
            },
        };
    };

    const after = (from: number, to: number) => {
        const stale = syncMapAuras(
            [placed('first', { at: { x: 9, y: 9 } }), berserkCarrier(from), hero(1)],
            map
        );

        const moved = [stale[0], { ...stale[1], battleData: berserkCarrier(to).battleData }, stale[2]];

        return advanceTurn({
            rules: DEFAULT_RULES,
            participants: moved,
            pending: [],
            scene: {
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
            },
            map,
            rng: () => 0.5,
        }).participants[2];
    };

    it('the check reads the aura it moved into', () => {
        expect(bonusOf(after(9, 2))).toBe(1);
    });

    it('and not the one it moved out of', () => {
        expect(bonusOf(after(2, 9))).toBeUndefined();
    });
});
