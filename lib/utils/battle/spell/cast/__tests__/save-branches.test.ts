import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Condition, Effect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const DC = 15;

const spellOf = (
    effects: Effect[],
    resolution: Record<string, unknown> = {}
): CastableSpell => ({
    id: 'sp',
    name: 'Test',
    level: 1,
    groupId: 'g',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: {
            kind: 'save',
            ability: 'constitution',
            onSuccess: 'none',
            ...resolution,
        },
        effects,
        raceModifiers: [],
    } as CastableSpell['definition'],
});

const casterOf = () => {
    const base = makeParticipant({ id: 'c' });

    return {
        ...base,
        spellcasting: {
            ...base.spellcasting,
            spellSlots: { '1': { max: 2, current: 2 } },
        },
    };
};

const enemy = (id: string, tweak?: (p: BattleParticipant) => void) => {
    const p = makeParticipant({ id, side: ParticipantSide.ENEMY });

    tweak?.(p);

    return p;
};

const cast = (
    spell: CastableSpell,
    targets: BattleParticipant[],
    rolls: Record<string, number>,
    map?: BattleMapConfig
) => {
    const caster = casterOf();

    return castSpell({
        rules: DEFAULT_RULES,
        caster,
        spell,
        targetIds: targets.map((t) => t.basicInfo.id),
        allParticipants: [caster, ...targets],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [3, 3],
        saveRolls: Object.entries(rolls).map(([participantId, roll]) => ({
            participantId,
            roll,
        })),
        grant: { spellId: 'sp', dc: DC, via: 'slotOrGrant' },
        rng: seq(0.5),
        ...(map && { map }),
    });
};

const after = (r: ReturnType<typeof cast>, id: string) =>
    r.allParticipantsUpdated.find((p) => p.basicInfo.id === id)!;

const poisonThenUnconscious: Effect[] = [
    { kind: 'applyCondition', condition: 'poisoned', duration: { rounds: 3 } },
    {
        kind: 'when',
        if: { type: 'saveResult', result: 'fail', byAtLeast: 5 },
        then: [
            {
                kind: 'applyCondition',
                condition: 'unconscious',
                duration: { rounds: 3 },
            },
        ],
    },
];

describe('saveResult in when', () => {
    it('fails by at least 5: both branches apply', () => {
        const r = cast(spellOf(poisonThenUnconscious), [enemy('e')], {
            e: DC - 5,
        });

        expect(findEffectMarker(after(r, 'e'), 'poisoned')).toBeDefined();
        expect(findEffectMarker(after(r, 'e'), 'unconscious')).toBeDefined();
    });

    it('fails by 4: only the first condition', () => {
        const r = cast(spellOf(poisonThenUnconscious), [enemy('e')], {
            e: DC - 4,
        });

        expect(findEffectMarker(after(r, 'e'), 'poisoned')).toBeUndefined();
        expect(findEffectMarker(after(r, 'e'), 'unconscious')).toBeUndefined();
    });

    it('success: nothing applies when onSuccess is none', () => {
        const r = cast(spellOf(poisonThenUnconscious), [enemy('e')], {
            e: 20,
        });

        expect(findEffectMarker(after(r, 'e'), 'unconscious')).toBeUndefined();
    });

    it('saveResult success branch applies despite onSuccess none', () => {
        const spell = spellOf([
            {
                kind: 'when',
                if: { type: 'saveResult', result: 'success' },
                then: [
                    {
                        kind: 'applyCondition',
                        condition: 'frightened',
                        duration: { rounds: 2 },
                    },
                ],
            },
        ]);

        const r = cast(spell, [enemy('e')], { e: 20 });

        expect(findEffectMarker(after(r, 'e'), 'frightened')).toBeDefined();
    });

    it('a spell-immune target gets nothing from a saveResult branch', () => {
        const immune = grantPassive(enemy('e'), [
            { kind: 'flag', flag: 'spellImmunity' },
        ]);

        const r = cast(spellOf(poisonThenUnconscious), [immune], { e: 1 });

        expect(findEffectMarker(after(r, 'e'), 'unconscious')).toBeUndefined();
    });
});

describe('per-target when conditions in one cast', () => {
    const sized = (id: string, size: 'medium' | 'huge') =>
        enemy(id, (p) => {
            p.abilities.size = size;
        });

    it('targetSize picks the branch per target', () => {
        const spell = spellOf(
            [
                {
                    kind: 'when',
                    if: { type: 'targetSize', who: 'eventTarget', max: 'medium' },
                    then: [
                        {
                            kind: 'applyCondition',
                            condition: 'prone',
                            duration: { rounds: 2 },
                        },
                    ],
                    else: [
                        {
                            kind: 'applyCondition',
                            condition: 'blinded',
                            duration: { rounds: 2 },
                        },
                    ],
                },
            ],
            { onSuccess: 'none' }
        );

        const r = cast(spell, [sized('m', 'medium'), sized('h', 'huge')], {
            m: 1,
            h: 1,
        });

        expect(findEffectMarker(after(r, 'm'), 'prone')).toBeDefined();
        expect(findEffectMarker(after(r, 'm'), 'blinded')).toBeUndefined();
        expect(findEffectMarker(after(r, 'h'), 'blinded')).toBeDefined();
        expect(findEffectMarker(after(r, 'h'), 'prone')).toBeUndefined();
    });

    it('onTerrain difficult reads the map per target', () => {
        const at = (id: string, x: number) =>
            enemy(id, (p) => {
                p.battleData.position = { x, y: 0 };
            });

        const map = {
            gridType: 'square',
            terrain: { '1:0': { kind: 'difficult' } },
        } as unknown as BattleMapConfig;

        const cond: Condition = {
            type: 'onTerrain',
            who: 'eventTarget',
            kind: 'difficult',
        };

        const spell = spellOf([
            {
                kind: 'when',
                if: cond,
                then: [
                    {
                        kind: 'applyCondition',
                        condition: 'restrained',
                        duration: { rounds: 2 },
                    },
                ],
                else: [
                    {
                        kind: 'applyCondition',
                        condition: 'prone',
                        duration: { rounds: 2 },
                    },
                ],
            },
        ]);

        const r = cast(spell, [at('a', 1), at('b', 5)], { a: 1, b: 1 }, map);

        expect(findEffectMarker(after(r, 'a'), 'restrained')).toBeDefined();
        expect(findEffectMarker(after(r, 'b'), 'prone')).toBeDefined();
    });
});

describe('saveModeIf', () => {
    const blight = spellOf(
        [{ kind: 'dealDamage', amount: { spellRoll: 100 }, damageType: 'necrotic' }],
        {
            onSuccess: 'half',
            saveModeIf: [
                {
                    if: { type: 'targetCreatureType', types: ['plant'] },
                    mode: 'disadvantage',
                },
            ],
        }
    );

    const modeOf = (r: ReturnType<typeof cast>) =>
        r.battleAction.actionDetails.savingThrows?.[0]?.mode;

    it('a plant rolls with disadvantage', () => {
        const plant = enemy('p', (p) => {
            p.abilities.creatureType = 'plant';
        });

        expect(modeOf(cast(blight, [plant], { p: 10 }))).toBe('disadvantage');
    });

    it('a humanoid rolls normally', () => {
        const human = enemy('h', (p) => {
            p.abilities.creatureType = 'humanoid';
        });

        expect(modeOf(cast(blight, [human], { h: 10 }))).toBeUndefined();
    });
});

describe('regression: no new fields', () => {
    it('an old save spell behaves as before', () => {
        const spell = spellOf([
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ]);

        const r = cast(spell, [enemy('e')], { e: 1 });

        expect(after(r, 'e').combatStats.currentHp).toBeLessThan(20);
    });
});
