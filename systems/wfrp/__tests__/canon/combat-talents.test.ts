import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { AttackType } from '@/lib/constants/battle';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { slotOf } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { canonDefence } from '@/systems/wfrp/rules/combat/defence';
import {
    hasMomentum,
    secondAttackBlocker,
    withTalentMomentum,
} from '@/systems/wfrp/rules/combat/momentum';
import {
    attackWith,
    canonRules,
    ctxOf,
    unit,
} from '@/systems/wfrp/rules/combat/resolve-attack/__tests__/fixtures';
import { buildAttackSetup } from '@/systems/wfrp/rules/combat/resolve-attack/setup';
import { feintDefence } from '@/systems/wfrp/rules/combat/resolve-attack/steps/feint';
import {
    canFeint,
    shrugsOffCritPenalties,
    withBoltExtraMove,
} from '@/systems/wfrp/rules/combat/talent-flags';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { FORTUNE_INPUT } from '@/systems/wfrp/rules/percentile/fortune/fortune';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { outnumberWeight } from '@/systems/wfrp/rules/traits/size';
import { fleeMutation } from '@/systems/wfrp/server/battle/flee-mutation';
import { mayFrenzy } from '@/systems/wfrppsychology/rules/frenzy';
import { wfrpFlagellantFrenzy } from '@/systems/wfrppsychology/rules/passions/flagellant';
import { psychologyState } from '@/systems/wfrppsychology/rules/state';
import { frenzyMutation } from '@/systems/wfrppsychology/server/frenzy-mutation';
import type { BattleParticipant } from '@/types/battle';

const rules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const talent = (name: string) => ({ kind: 'wfrpTalent', talent: name });

const withEffects = (
    p: BattleParticipant,
    ...effects: unknown[]
): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        resolvedAbilities: [trait(effects, { key: 'tal' })],
    },
});

const bearer = (name: string, id = 'a') => withEffects(unit(id), talent(name));

const heroAt = (...effects: unknown[]): BattleParticipant => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return withEffects(
        {
            ...base,
            abilities: { ...base.abilities, system: slotOf() },
            battleData: { ...base.battleData, position: { x: 5, y: 5 } },
        },
        ...effects
    );
};

const foeAt = (id: string, x: number, y: number): BattleParticipant => {
    const base = participant(id, {
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    });

    return withWfrpState(
        {
            ...base,
            abilities: { ...base.abilities, system: slotOf() },
            battleData: { ...base.battleData, position: { x, y } },
        },
        { engagedWith: { hero: 2 } }
    );
};

const ctx = (participants: BattleParticipant[]) => {
    const c = context({ participants, rng: () => 0.5, isDM: true });

    return { ...c, meta: { ...c.meta, rules } };
};

describe('battle-press (combatMaster)', () => {
    it('counts for two when working out outnumbering', () => {
        expect(outnumberWeight(unit('a'))).toBe(1);
        expect(outnumberWeight(bearer('combatMaster'))).toBe(2);
    });
});

describe('blood-fury (frenzy)', () => {
    const foes = [foeAt('f', 9, 5)];

    it('the talent or a Frenzy passion allows a manual Frenzy; nothing else does', () => {
        expect(mayFrenzy(heroAt())).toBe(false);
        expect(mayFrenzy(heroAt(talent('frenzy')))).toBe(true);
        expect(
            mayFrenzy(heroAt({ kind: 'wfrpPassion', passion: 'frenzy' }))
        ).toBe(true);
    });

    it('the mutation rejects a hero without the talent', () => {
        expect(() =>
            frenzyMutation(ctx([heroAt(), ...foes]), {
                participantId: 'hero',
                roll: 1,
            })
        ).toThrow(WFRP_ERRORS.FRENZY_NO_TALENT);
    });

    it('the mutation lets a talent bearer in', () => {
        const out = frenzyMutation(ctx([heroAt(talent('frenzy')), ...foes]), {
            participantId: 'hero',
            roll: 1,
        });

        expect(
            psychologyState(
                out.participants.find((p) => p.basicInfo.id === 'hero')!
            ).frenzy
        ).toBe(true);
    });
});

describe('bolt-for-it (flee)', () => {
    it('Flee takes no Broken level, the foes still gain Momentum', () => {
        const out = fleeMutation(
            ctx([heroAt(talent('flee')), foeAt('a', 6, 5)]),
            { participantId: 'hero' }
        );

        const hero = out.participants.find((p) => p.basicInfo.id === 'hero')!;

        expect(conditionLevel(hero, 'broken')).toBe(0);
        expect(wfrpState(hero).moveMode).toBe('flee');
        expect(
            hasMomentum(out.participants.find((p) => p.basicInfo.id === 'a')!)
        ).toBe(true);
    });

    it('without the talent Flee still breaks the runner', () => {
        const out = fleeMutation(ctx([heroAt(), foeAt('a', 6, 5)]), {
            participantId: 'hero',
        });

        expect(
            conditionLevel(
                out.participants.find((p) => p.basicInfo.id === 'hero')!,
                'broken'
            )
        ).toBe(1);
    });

    it('Resolute keeps the runner Momentum when the Cool test passes (rng reaches the condition)', () => {
        const keeps = (rng: () => number) => {
            const c = ctx([
                withWfrpState(heroAt(talent('resolute')), { momentum: true }),
                foeAt('a', 6, 5),
            ]);

            const out = fleeMutation({ ...c, rng }, { participantId: 'hero' });

            return hasMomentum(
                out.participants.find((p) => p.basicInfo.id === 'hero')!
            );
        };

        expect(keeps(() => 0.01)).toBe(true);
        expect(keeps(() => 0.99)).toBe(false);
    });

    it('a disengage grants one more Move', () => {
        const plain = heroAt();

        const fast = heroAt(talent('flee'));

        expect(withBoltExtraMove(plain, rules)).toBe(plain);
        expect(
            withBoltExtraMove(fast, rules).battleData.extraMovement ?? 0
        ).toBeGreaterThan(0);
    });
});

describe('false-attack (feint)', () => {
    it('needs the talent, Momentum in the attacker and none in the target', () => {
        const a = withWfrpState(bearer('feint'), { momentum: true });

        const t = unit('t', ParticipantSide.ENEMY, 1);

        expect(canFeint(a, t)).toBe(true);
        expect(canFeint(bearer('feint'), t)).toBe(false);
        expect(canFeint(a, withWfrpState(t, { momentum: true }))).toBe(false);
        expect(canFeint(withWfrpState(unit('a'), { momentum: true }), t)).toBe(
            false
        );
    });
});

describe('flurry-strike (furiousAssault)', () => {
    const weapons = (a: BattleParticipant): BattleParticipant => ({
        ...a,
        actionFlags: { ...a.actionFlags, hasUsedAction: true },
        battleData: {
            ...a.battleData,
            attacks: [
                {
                    ...attackWith(AttackType.MELEE, {
                        qualities: [],
                        flaws: [],
                        hand: 'main',
                    }),
                },
            ],
        },
    });

    it('after a melee hit one weapon is enough, once per turn', () => {
        const a = weapons(
            withWfrpState(bearer('furiousAssault'), {
                momentum: true,
                lastHand: 'main',
                meleeHit: true,
            })
        );

        expect(secondAttackBlocker(a, rules)).toBeNull();
        expect(
            secondAttackBlocker(
                withWfrpState(a, { momentumAttack: true }),
                rules
            )
        ).toBe('used');
    });

    it('without a hit, or without the talent, a single weapon does not allow it', () => {
        const base = withWfrpState(bearer('furiousAssault'), {
            momentum: true,
            lastHand: 'main',
        });

        expect(secondAttackBlocker(weapons(base), rules)).toBe('weapons');

        const plain = weapons(
            withWfrpState(unit('a'), {
                momentum: true,
                lastHand: 'main',
                meleeHit: true,
            })
        );

        expect(secondAttackBlocker(plain, rules)).toBe('weapons');
    });
});

describe('giant-s-bane (slayer) and turn-the-tables (reversal)', () => {
    const resolved = (): Parameters<typeof withTalentMomentum>[0] => ({
        isHit: true,
        lines: [],
        attackRoll: {} as never,
    });

    it('slayer: a larger charger hands the bearer Momentum', () => {
        const target = bearer('slayer', 't');

        const big = withWfrpState(unit('a'), { moveMode: 'charge' });

        const sized = {
            ...big,
            abilities: {
                ...big.abilities,
                system: slotOf(undefined, { size: 'large' } as never),
            },
        };

        const out = withTalentMomentum(
            resolved(),
            ctxOf({ attacker: sized, target }),
            false
        );

        expect(hasMomentum(out.targetUpdate!(target))).toBe(true);
    });

    it('slayer: a charger of the same size gives nothing', () => {
        const target = bearer('slayer', 't');

        const out = withTalentMomentum(
            resolved(),
            ctxOf({
                attacker: withWfrpState(unit('a'), { moveMode: 'charge' }),
                target,
            }),
            false
        );

        expect(out.targetUpdate).toBeUndefined();
    });

    it('reversal: a struck bearer keeps Momentum when their own test passed', () => {
        const target = withWfrpState(bearer('reversal', 't'), {
            momentum: true,
        });

        const base = {
            ...resolved(),
            targetUpdate: (p: BattleParticipant) =>
                withWfrpState(p, { momentum: undefined }),
        };

        const kept = withTalentMomentum(base, ctxOf({ target }), true);

        expect(hasMomentum(kept.targetUpdate!(target))).toBe(true);

        const lost = withTalentMomentum(base, ctxOf({ target }), false);

        expect(hasMomentum(lost.targetUpdate!(target))).toBe(false);
    });
});

describe('short-blade-trick (inFighter)', () => {
    it('the longer weapon of the defender gives no defence bonus against the bearer', () => {
        const attackerWeapon = attackWith(AttackType.MELEE, {
            qualities: [],
            flaws: [],
            reach: 'short',
        } as never);

        const longSword: BattleParticipant = (() => {
            const d = unit('d', ParticipantSide.ENEMY, 1);

            return {
                ...d,
                battleData: {
                    ...d.battleData,
                    attacks: [
                        attackWith(AttackType.MELEE, {
                            qualities: [],
                            flaws: [],
                            reach: 'long',
                            hand: 'main',
                        } as never),
                    ],
                },
            };
        })();

        const edition = { attackTarget: 'skill', sizeModel: 'canon' } as never;

        const plain = canonDefence(
            longSword,
            attackerWeapon,
            edition,
            unit('a')
        );

        const trick = canonDefence(
            longSword,
            attackerWeapon,
            edition,
            bearer('inFighter')
        );

        expect(plain.sl.parry - trick.sl.parry).toBe(1);
    });
});

describe('penance-bearer (flagellant)', () => {
    it('shrugs off critical wound penalties', () => {
        expect(shrugsOffCritPenalties(bearer('flagellant'))).toBe(true);
        expect(shrugsOffCritPenalties(unit('a'))).toBe(false);
    });

    const hurt = (p: BattleParticipant) => ({
        participant: p,
        participants: [p],
        messages: [] as never[],
    });

    const run = (p: BattleParticipant, amount = 3) =>
        wfrpFlagellantFrenzy(
            { amount, rules: canonRules, round: 1 } as never,
            hurt(p)
        );

    it('with a Frenzy of their own the first wound starts it, no test', () => {
        const p = withEffects(
            unit('a'),
            talent('flagellant'),
            talent('frenzy')
        );

        const out = run(p);

        expect(psychologyState(out.participant).frenzy).toBe(true);
        expect(out.messages).toHaveLength(1);
    });

    it('without a Frenzy source, a wound of zero or no talent changes nothing', () => {
        const only = bearer('flagellant');

        expect(run(only).participant).toBe(only);

        const both = withEffects(
            unit('a'),
            talent('flagellant'),
            talent('frenzy')
        );

        expect(run(both, 0).participant).toBe(both);
    });
});

describe('feint defence', () => {
    const setup = (attacker: BattleParticipant, feint: boolean) =>
        buildAttackSetup(
            ctxOf({
                attacker,
                system: FORTUNE_INPUT.write({
                    kind: 'none',
                    ...(feint && { mods: { feint: true } }),
                }),
            })
        );

    const held = withWfrpState(bearer('feint'), { momentum: true });

    it('the target defends with Intuition when the feint is declared and allowed', () => {
        expect(feintDefence(setup(held, true))?.kind).toBe('intuition');
    });

    it('nothing changes without the declaration or the talent', () => {
        expect(feintDefence(setup(held, false))).toBeUndefined();
        expect(
            feintDefence(
                setup(withWfrpState(unit('a'), { momentum: true }), true)
            )
        ).toBeUndefined();
    });
});
