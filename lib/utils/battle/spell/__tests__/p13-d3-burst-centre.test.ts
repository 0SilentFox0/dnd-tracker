import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle-grid';

const map: BattleMapConfig = {
    cols: 30,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const at = (p: BattleParticipant, position: GridPoint): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position },
});

const foe = (id: string, position: GridPoint) =>
    at(makeParticipant({ id, side: ParticipantSide.ENEMY }), position);

const hp = (r: { allParticipantsUpdated: BattleParticipant[] }, id: string) =>
    r.allParticipantsUpdated.find((p) => p.basicInfo.id === id)?.combatStats
        .currentHp;

const trigger = {
    save: { ability: 'dexterity' as const },
    effects: [
        {
            kind: 'dealDamage' as const,
            amount: { spellRoll: 100 },
            damageType: 'radiant',
        },
    ],
};

const spellOf = (
    targeting: CastableSpell['definition']['targeting'],
    effects: SpellEffect[]
): CastableSpell => ({
    id: 'x',
    name: 'X',
    level: 0,
    groupId: 'Monster Actions',
    definition: {
        dice: 0,
        cost: 'action',
        targeting,
        resolution: { kind: 'auto' },
        effects,
        raceModifiers: [],
    },
});

const cast = (
    spell: CastableSpell,
    ps: BattleParticipant[],
    aim?: GridPoint,
    targetIds: string[] = []
) =>
    castSpell({
        rules: DEFAULT_RULES,
        caster: ps[0],
        spell,
        targetIds,
        allParticipants: ps,
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0,
        map,
        ...(aim && { aim }),
    });

describe('burst centred on the caster after a teleport', () => {
    const solar = spellOf({ kind: 'self' }, [
        { kind: 'teleportSelf', feet: 60 },
        {
            kind: 'burst',
            centre: 'self',
            excludeTargets: true,
            radiusFeet: 10,
            dice: '2d10',
            trigger,
        },
    ]);

    const ps = () => [
        at(makeParticipant({ id: 'c' }), { x: 0, y: 5 }),
        foe('old', { x: 1, y: 5 }),
        foe('new', { x: 10, y: 5 }),
        foe('far', { x: 20, y: 5 }),
    ];

    it('hurts creatures around the destination, not the start or the caster', () => {
        const r = cast(solar, ps(), { x: 11, y: 5 });

        expect(hp(r, 'new')).toBeLessThan(20);
        expect(hp(r, 'old')).toBe(20);
        expect(hp(r, 'far')).toBe(20);
        expect(hp(r, 'c')).toBe(20);
    });
});

describe('burst centred on the aimed cell', () => {
    const fling = spellOf({ kind: 'enemy', range: 30 }, [
        {
            kind: 'burst',
            centre: 'aim',
            excludeTargets: true,
            radiusFeet: 0,
            dice: '4d8',
            trigger,
        },
    ]);

    it('affects only creatures standing in the cell and spares the targets', () => {
        const ps = [
            at(makeParticipant({ id: 'c' }), { x: 0, y: 5 }),
            foe('thrown', { x: 1, y: 5 }),
            foe('there', { x: 8, y: 5 }),
            foe('beside', { x: 9, y: 5 }),
        ];

        const r = cast(fling, ps, { x: 8, y: 5 }, ['thrown']);

        expect(hp(r, 'there')).toBeLessThan(20);
        expect(hp(r, 'beside')).toBe(20);
        expect(hp(r, 'thrown')).toBe(20);
    });
});

describe('moveSelf aimEnd', () => {
    const charge = spellOf(
        { kind: 'template', shape: 'line', size: 50, side: 'enemy', maxTargets: 20 },
        [{ kind: 'moveSelf', to: 'aimEnd' }]
    );

    it('puts the caster on the far end of the line', () => {
        const ps = [
            at(makeParticipant({ id: 'c' }), { x: 0, y: 5 }),
            foe('a', { x: 4, y: 5 }),
        ];

        const r = cast(charge, ps, { x: 3, y: 5 });

        const pos = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'c')
            ?.battleData.position;

        expect(pos?.y).toBe(5);
        expect(pos?.x).toBeGreaterThanOrEqual(9);
    });
});
