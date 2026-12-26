import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import {
    grantedAbilitiesOf,
    resolvedAbilitiesOf,
} from '@/lib/utils/abilities/engine/core/participants';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import type { BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const map: BattleMapConfig = {
    cols: 40,
    rows: 10,
    background: null,
    opacity: 0.3,
};

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const caster = (id = 'c', dc = 17): BattleParticipant => {
    const c = at(makeParticipant({ id }), 0);

    return {
        ...c,
        spellcasting: {
            ...c.spellcasting,
            spellSaveDC: dc,
            spellSlots: { '1': { max: 2, current: 2 } },
        },
    };
};

const ally = (): BattleParticipant => at(makeParticipant({ id: 't' }), 1);

const grant = (
    over: Partial<Extract<SpellEffect, { kind: 'grantAbility' }>> = {}
): SpellEffect => ({
    kind: 'grantAbility',
    target: 'targets',
    duration: { rounds: 5 },
    ability: {
        id: 'g',
        name: 'Granted',
        trigger: { event: 'turnEnd' },
        save: { ability: 'dexterity', dc: 10 },
        effects: [
            { kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 },
        ],
    },
    ...over,
});

const spellOf = (
    effects: SpellEffect[],
    targeting: 'self' | 'ally'
): CastableSpell => ({
    id: 'sp',
    name: 'Ward Spell',
    level: 1,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: targeting === 'self' ? { kind: 'self' } : { kind: 'ally' },
        resolution: { kind: 'auto' },
        effects,
        raceModifiers: [],
    },
});

const cast = (
    effects: SpellEffect[],
    from: BattleParticipant,
    all: BattleParticipant[],
    targetIds: string[]
) =>
    castSpell({
        rules: DEFAULT_RULES,
        caster: from,
        spell: spellOf(effects, targetIds.length ? 'ally' : 'self'),
        targetIds,
        allParticipants: all,
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.5,
        map,
    }).allParticipantsUpdated as BattleParticipant[];

const byId = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

const wfrpPerson = (p: BattleParticipant, wp: number): BattleParticipant => ({
    ...p,
    abilities: {
        ...p.abilities,
        system: slotOf({
            ...DEFAULT_CHARACTERISTICS,
            base: { ...DEFAULT_CHARACTERISTICS.base, wp },
        }),
    },
});

const castGrant = (
    abilityEffects: unknown[],
    duration: unknown = { rounds: 5 }
) =>
    grant({
        ability: {
            id: 'g',
            name: 'Granted',
            trigger: { event: 'passive' },
            effects: abilityEffects,
        },
        duration,
    } as never);

describe('grantAbility cast values', () => {
    it('freezes { cast } from the caster, not the holder', () => {
        const c = wfrpPerson(caster(), 42);

        const t = wfrpPerson(ally(), 22);

        const ps = cast(
            [
                castGrant([
                    {
                        kind: 'wfrpArmour',
                        head: { cast: 'wpb' },
                        body: 1,
                        arm: 1,
                        leg: 1,
                    },
                ]),
            ],
            c,
            [c, t],
            ['t']
        );

        expect(grantedAbilitiesOf(byId(ps, 't'))[0].effects[0]).toMatchObject({
            head: 4,
        });
    });

    it('sl comes from the cast margin (0 without a test)', () => {
        const c = caster();

        const ps = cast(
            [
                castGrant([
                    {
                        kind: 'wfrpPsychology',
                        psychology: 'fear',
                        value: { cast: '1+floor(sl/2)' },
                    },
                ]),
            ],
            c,
            [c, ally()],
            ['t']
        );

        expect(grantedAbilitiesOf(byId(ps, 't'))[0].effects[0]).toMatchObject({
            value: 1,
        });
    });

    it('a { formula } duration is still computed from the caster', () => {
        const c = wfrpPerson(caster(), 42);

        const ps = cast(
            [
                castGrant([{ kind: 'wfrpTalent', talent: 'x' }], {
                    rounds: { formula: 'wpb' },
                }),
            ],
            c,
            [c, ally()],
            ['t']
        );

        expect(byId(ps, 't').battleData.activeEffects[0].duration).toBe(4);
    });

    it('an ability without { cast } keeps the authored reference', () => {
        const c = caster();

        const effect = grant();

        const ps = cast([effect], c, [c, ally()], ['t']);

        expect(grantedAbilitiesOf(byId(ps, 't'))[0].effects).toBe(
            (effect as { ability: { effects: unknown } }).ability.effects
        );
    });
});

describe('grantAbility granted attacks', () => {
    it('a system without the grantedAttacks hook writes none', () => {
        const c = caster();

        const ps = cast(
            [castGrant([{ kind: 'wfrpAttack', attack: 'melee', damage: 3 }])],
            c,
            [c, ally()],
            ['t']
        );

        expect(
            byId(ps, 't').battleData.activeEffects[0].grantedAttacks
        ).toBeUndefined();
    });
});

describe('grantAbility cast', () => {
    it('attaches the ability to the targets for the duration', () => {
        const c = caster();

        const ps = cast([grant()], c, [c, ally()], ['t']);

        const target = byId(ps, 't');

        const [granted] = resolvedAbilitiesOf(target);

        expect(granted.key).toBe('grant:spell:sp#0:g');
        expect(granted.source.type).toBe('effect');
        expect(grantedAbilitiesOf(byId(ps, 'c'))).toEqual([]);
        expect(target.battleData.activeEffects[0]).toMatchObject({
            duration: 5,
            granted: { casterId: 'c' },
        });
    });

    it('target self grants the caster only', () => {
        const c = caster();

        const ps = cast([grant({ target: 'self' })], c, [c, ally()], []);

        expect(grantedAbilitiesOf(byId(ps, 'c'))).toHaveLength(1);
        expect(grantedAbilitiesOf(byId(ps, 't'))).toHaveLength(0);
    });

    it('useCasterDc copies the cast save DC, otherwise the authored DC stays', () => {
        const c = caster('c', 17);

        const withDc = cast(
            [grant({ useCasterDc: true })],
            c,
            [c, ally()],
            ['t']
        );

        const without = cast([grant()], c, [c, ally()], ['t']);

        expect(grantedAbilitiesOf(byId(withDc, 't'))[0].save?.dc).toBe(17);
        expect(grantedAbilitiesOf(byId(without, 't'))[0].save?.dc).toBe(10);
    });

    it('two casters on one target give a single granted ability', () => {
        const c1 = caster('c');

        const c2 = caster('d');

        const all = [c1, c2, ally()];

        const first = cast([grant()], c1, all, ['t']);

        const second = cast([grant()], c2, first, ['t']);

        const target = byId(second, 't');

        expect(target.battleData.activeEffects).toHaveLength(2);
        expect(grantedAbilitiesOf(target)).toHaveLength(1);
    });

    it('consumeOnUse is carried onto the effect', () => {
        const c = caster();

        const ps = cast([grant({ consumeOnUse: true })], c, [c, ally()], ['t']);

        expect(
            byId(ps, 't').battleData.activeEffects[0].granted?.consumeOnUse
        ).toBe(true);
    });

    describe('save-gated grant on an enemy', () => {
        const foe = (): BattleParticipant =>
            at(makeParticipant({ id: 'f', side: ParticipantSide.ENEMY }), 2);

        const run = (roll: number) => {
            const c = caster();

            const base = spellOf([grant()], 'ally');

            return castSpell({
                rules: DEFAULT_RULES,
                caster: c,
                spell: {
                    ...base,
                    definition: {
                        ...base.definition,
                        targeting: { kind: 'enemy' },
                        resolution: {
                            kind: 'save',
                            ability: 'wisdom',
                            onSuccess: 'none',
                        },
                    },
                } as CastableSpell,
                targetIds: ['f'],
                allParticipants: [c, foe()],
                currentRound: 1,
                battleId: 'b',
                diceRolls: [],
                saveRolls: [{ participantId: 'f', roll }],
                rng: () => 0.5,
                map,
            }).allParticipantsUpdated as BattleParticipant[];
        };

        it('a target that saves gets no grant', () => {
            expect(grantedAbilitiesOf(byId(run(20), 'f'))).toEqual([]);
        });

        it('a target that fails gets a debuff carrier', () => {
            const f = byId(run(1), 'f');

            expect(grantedAbilitiesOf(f)).toHaveLength(1);
            expect(f.battleData.activeEffects[0].type).toBe('debuff');
        });
    });
});
