import { describe, expect, it } from 'vitest';

import { CombatStatus, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { resolveSpellTargets } from '@/lib/utils/battle/spell/spell-targeting';
import { spellHeals } from '@/lib/utils/battle/spell/targeting/healing';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { type Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { startDying } from '@/systems/deathsaves/rules/start';
import { deathSavesOf } from '@/systems/deathsaves/rules/state';
import type { BattleParticipant } from '@/types/battle';

const rules: Ruleset = {
    ...DEFAULT_RULES,
    deathSaves: { ...DEFAULT_RULES.deathSaves, enabled: true },
};

const cure: CastableSpell = {
    id: 'cure',
    name: 'Зцілення ран',
    level: 1,
    groupId: 'light',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'ally' },
        resolution: { kind: 'auto' },
        effects: [{ kind: 'heal', amount: { spellRoll: 100 } }],
        raceModifiers: [],
    },
};

const caster = (): BattleParticipant => {
    const p = makeParticipant({ id: 'c' });

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            spellSlots: { '1': { max: 2, current: 2 } },
        },
    };
};

const downed = () => startDying(makeParticipant({ id: 'a', hp: 0 }), rules);

describe('лікування героя, що вмирає', () => {
    it('ціль-союзник у стані кидків смерті приймається, мертвий ні', () => {
        const dead = {
            ...downed(),
            battleData: { ...downed().battleData, deathSaves: undefined },
            combatStats: { ...downed().combatStats, status: CombatStatus.DEAD },
        };

        expect(
            resolveSpellTargets(
                [caster(), downed()],
                caster(),
                cure,
                resolveTargeting(cure.definition.targeting, null),
                ['a'], { map: null, rules: DEFAULT_RULES }
            ).ok
        ).toBe(true);
        expect(
            resolveSpellTargets(
                [caster(), dead],
                caster(),
                cure,
                resolveTargeting(cure.definition.targeting, null),
                ['a'], { map: null, rules: DEFAULT_RULES }
            ).ok
        ).toBe(false);
    });

    it('не дозволяє бити ворога, що вмирає', () => {
        const foe = {
            ...downed(),
            basicInfo: { ...downed().basicInfo, side: ParticipantSide.ENEMY },
        };

        expect(
            resolveSpellTargets(
                [caster(), foe],
                caster(),
                cure,
                { kind: 'enemy' },
                ['a'], { map: null, rules: DEFAULT_RULES }
            ).ok
        ).toBe(false);
    });

    describe('a mass heal reaches the dying', () => {
        const heals = { ...cure, heals: true };

        const map = { cols: 20, rows: 20, background: null, opacity: 0.3 };

        const on = (p: BattleParticipant, x: number): BattleParticipant => ({
            ...p,
            battleData: { ...p.battleData, position: { x, y: 5 } },
        });

        const foe = () => ({
            ...downed(),
            basicInfo: {
                ...downed().basicInfo,
                id: 'f',
                side: ParticipantSide.ENEMY,
            },
        });

        const circle = {
            kind: 'template',
            shape: 'circle',
            size: 30,
            side: 'ally',
            maxTargets: 6,
            range: 60,
        } as const;

        const reached = (
            spell: CastableSpell & { heals?: boolean },
            targeting: Parameters<typeof resolveSpellTargets>[3]
        ) => {
            const c = on(caster(), 2);

            const r = resolveSpellTargets(
                [c, on(downed(), 4), on(foe(), 5)],
                c,
                spell,
                targeting,
                [],
                { map, rules, targetCell: { x: 4, y: 5 } }
            );

            return r.ok && [...r.targetIds].sort();
        };

        it.each([
            ['all allies', { kind: 'allAllies' } as const],
            ['a template', circle],
        ])('%s: the dying ally, not the dying foe', (_name, targeting) => {
            expect(reached(heals, targeting)).toEqual(['a', 'c']);
            expect(reached(cure, targeting)).toEqual(['c']);
        });

        it('only a spell that heals its targets and hurts nobody counts', () => {
            const heal = cure.definition.effects;

            const hurt = {
                kind: 'dealDamage',
                amount: 5,
                damageType: 'fire',
            } as const;

            const leech = {
                kind: 'heal',
                target: 'self',
                amount: 5,
            } as const;

            expect(spellHeals(heal)).toBe(true);
            expect(spellHeals([...heal, hurt])).toBe(false);
            expect(spellHeals([leech])).toBe(false);
            expect(spellHeals(undefined)).toBe(false);
        });

        it('one pool is shared with the dying ally, who comes round', () => {
            const c = caster();

            const r = castSpell({
                caster: c,
                spell: {
                    ...cure,
                    definition: {
                        ...cure.definition,
                        dice: 0,
                        targeting: { kind: 'allAllies' },
                        effects: [{ kind: 'heal', amount: 10, pool: true }],
                    },
                },
                targetIds: ['c', 'a'],
                allParticipants: [c, downed()],
                currentRound: 1,
                battleId: 'b',
                diceRolls: [],
                rng: seq(0.5),
                rules,
            });

            const a = r.allParticipantsUpdated.find(
                (p) => p.basicInfo.id === 'a'
            );

            expect(a?.combatStats).toMatchObject({
                currentHp: 10,
                status: CombatStatus.ACTIVE,
            });
        });
    });

    it('зцілення будить героя й чистить кидки смерті', () => {
        const c = caster();

        const r = castSpell({
            caster: c,
            spell: cure,
            targetIds: ['a'],
            allParticipants: [c, downed()],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [3, 3],
            rng: seq(0.5),
            rules,
        });

        const a = r.allParticipantsUpdated.find((p) => p.basicInfo.id === 'a');

        expect(a?.combatStats.currentHp).toBeGreaterThan(0);
        expect(a?.combatStats.status).toBe(CombatStatus.ACTIVE);
        expect(a && deathSavesOf(a)).toBeUndefined();
    });
});
