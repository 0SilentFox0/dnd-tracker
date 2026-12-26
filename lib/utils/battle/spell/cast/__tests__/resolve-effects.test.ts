import { describe, expect, it } from 'vitest';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { castSpell } from '@/lib/utils/battle/spell';
import type {
    CastableSpell,
    CastSpellParams,
} from '@/lib/utils/battle/types/spell-process';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig, GridPoint } from '@/types/battle/grid';

const rules = parseRules(initialRules({ key: 'dnd5e' }));

const necrotic: Effect = {
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType: 'necrotic',
};

const drain: Effect = {
    kind: 'heal',
    target: 'self',
    amount: { percentOf: 'eventDamage', value: 50 },
};

const poison: Effect = {
    kind: 'applyCondition',
    condition: 'poisoned',
    duration: { rounds: 3 },
};

type Definition = CastableSpell['definition'];

const spellOf = (
    effects: Definition['effects'],
    over: Partial<Definition> = {}
): CastableSpell => ({
    id: 'sp',
    name: 'Drain',
    level: 0,
    groupId: 'necromancy',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'area', side: 'enemy', maxTargets: 3 },
        resolution: { kind: 'attack' },
        effects,
        raceModifiers: [],
        ...over,
    },
});

const save = (onSuccess: 'half' | 'none'): Partial<Definition> => ({
    resolution: { kind: 'save', ability: 'dexterity', onSuccess },
});

const caster = (hp = 5): BattleParticipant => {
    const p = makeParticipant({ id: 'c', hp });

    return { ...p, spellcasting: { ...p.spellcasting, spellAttackBonus: 5 } };
};

const foe = (id: string, hp = 20) =>
    makeParticipant({ id, side: ParticipantSide.ENEMY, hp, maxHp: 20 });

const resisting = (id: string, percent: number) =>
    grantPassive(foe(id), [
        { kind: 'flag', flag: 'resistance', damageType: 'necrotic', percent },
    ]);

const at = (p: BattleParticipant, position: GridPoint): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position },
});

// two dice, 4 + 4; AC 14 and +5 to hit; save DC 15
function cast(
    spell: CastableSpell,
    d20: Record<string, number>,
    participants: BattleParticipant[],
    over: Partial<CastSpellParams> = {}
) {
    const rolls = Object.entries(d20).map(([participantId, roll]) => ({
        participantId,
        roll,
    }));

    const isAttack = spell.definition.resolution.kind === 'attack';

    const r = castSpell({
        caster: participants[0],
        spell,
        targetIds: Object.keys(d20),
        allParticipants: participants,
        currentRound: 1,
        battleId: 'b',
        diceRolls: [4, 4],
        dice: { count: 2, sides: 6 },
        ...(isAttack ? { attackRolls: rolls } : { saveRolls: rolls }),
        grant: { spellId: 'sp', dc: 15, via: 'slotOrGrant' },
        rng: () => 0.5,
        rules,
        ...over,
    });

    return (id: string) =>
        r.allParticipantsUpdated.find(
            (p) => p.basicInfo.id === id
        ) as BattleParticipant;
}

const hp = (p: BattleParticipant) => p.combatStats.currentHp;

const poisoned = (p: BattleParticipant) =>
    findEffectMarker(p, 'poisoned') !== undefined;

describe('life drain: the caster heals by the damage that really landed', () => {
    const touch = spellOf([necrotic, drain]);

    it.each([
        ['hit', foe('e'), 12, 12, 4],
        ['miss', foe('e'), 3, 20, 0],
        ['resisted hit', resisting('e', 50), 12, 16, 2],
        ['immune target', resisting('e', 100), 12, 20, 0],
    ])('%s', (_name, target, roll, targetHp, healed) => {
        const after = cast(touch, { e: roll }, [caster(), target]);

        expect(hp(after('e'))).toBe(targetHp);
        expect(hp(after('c'))).toBe(5 + healed);
    });

    it('several targets: one heal by the damage of all of them', () => {
        const after = cast(
            spellOf([necrotic, drain], save('half')),
            { e1: 2, e2: 19 },
            [caster(), foe('e1'), foe('e2')]
        );

        expect([hp(after('e1')), hp(after('e2'))]).toEqual([12, 16]);
        expect(hp(after('c'))).toBe(5 + 6);
    });

    it('never heals above max HP', () => {
        const after = cast(touch, { e: 12 }, [caster(18), foe('e')]);

        expect(hp(after('c'))).toBe(20);
    });
});

describe('per-target effects follow the outcome of their own target', () => {
    it('attack: only the target that was hit takes damage and the condition', () => {
        const after = cast(
            spellOf([necrotic, poison]),
            { e1: 12, e2: 3 },
            [caster(), foe('e1'), foe('e2')]
        );

        expect([hp(after('e1')), hp(after('e2'))]).toEqual([12, 20]);
        expect([poisoned(after('e1')), poisoned(after('e2'))]).toEqual([
            true,
            false,
        ]);
    });

    it('save for half: the condition is avoided, half the damage is not', () => {
        const after = cast(
            spellOf([necrotic, poison], save('half')),
            { e1: 2, e2: 19 },
            [caster(), foe('e1'), foe('e2')]
        );

        expect([hp(after('e1')), hp(after('e2'))]).toEqual([12, 16]);
        expect([poisoned(after('e1')), poisoned(after('e2'))]).toEqual([
            true,
            false,
        ]);
    });

    it('save for nothing: a made save avoids everything', () => {
        const after = cast(
            spellOf([necrotic, poison], save('none')),
            { e1: 19 },
            [caster(), foe('e1')]
        );

        expect(hp(after('e1'))).toBe(20);
        expect(poisoned(after('e1'))).toBe(false);
    });

    it('a target downed by the damage stays down after the next effect of the spell', () => {
        const after = cast(spellOf([necrotic, poison]), { e: 12 }, [
            caster(),
            foe('e', 3),
        ]);

        expect(after('e').combatStats).toMatchObject({
            currentHp: 0,
            status: CombatStatus.UNCONSCIOUS,
        });
    });
});

describe('teleport with a passenger', () => {
    const map: BattleMapConfig = {
        cols: 20,
        rows: 10,
        background: null,
        opacity: 0.3,
    };

    const door = spellOf(
        [{ kind: 'teleportSelf', feet: 60, passenger: true }],
        { targeting: { kind: 'self' }, resolution: { kind: 'auto' } }
    );

    const jump = (
        neighbour: BattleParticipant,
        over: Partial<CastSpellParams> = {}
    ) =>
        cast(
            door,
            { c: 0 },
            [at(caster(), { x: 0, y: 0 }), at(neighbour, { x: 1, y: 0 })],
            {
                map,
                aim: { x: 8, y: 4 },
                passengerId: neighbour.basicInfo.id,
                ...over,
            }
        );

    const positionOf = (p: BattleParticipant) => p.battleData.position;

    it('takes a willing ally along', () => {
        const after = jump(makeParticipant({ id: 'ally' }));

        const landed = positionOf(after('ally')) as GridPoint;

        expect(positionOf(after('c'))).toEqual({ x: 8, y: 4 });
        expect(
            Math.max(Math.abs(landed.x - 8), Math.abs(landed.y - 4))
        ).toBe(1);
    });

    it('never takes an enemy, even when asked to', () => {
        const after = jump(foe('e'));

        expect(positionOf(after('c'))).toEqual({ x: 8, y: 4 });
        expect(positionOf(after('e'))).toEqual({ x: 1, y: 0 });
    });

    it('a preview moves nobody', () => {
        const after = jump(makeParticipant({ id: 'ally' }), { dryRun: true });

        expect(positionOf(after('c'))).toEqual({ x: 0, y: 0 });
        expect(positionOf(after('ally'))).toEqual({ x: 1, y: 0 });
    });
});
