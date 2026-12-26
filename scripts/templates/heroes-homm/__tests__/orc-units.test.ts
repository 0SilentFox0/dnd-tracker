import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { abilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-mutation';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { moveMutation } from '@/lib/server/battles/mutations/move/move-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { withCourage } from '@/lib/test/courage';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import {
    collectModifiers,
    statWithModifiers,
} from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { withinLimits } from '@/lib/utils/abilities/engine/core/run/usage';
import { scaleValue } from '@/lib/utils/abilities/engine/core/scales/reading';
import type { Rng } from '@/lib/utils/abilities/engine/core/types';
import {
    applyAuraZone,
    areaAuras,
} from '@/lib/utils/abilities/engine/effects/area-aura';
import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { hasCondition } from '@/lib/utils/battle/conditions/query';
import { averageAttackDamage } from '@/lib/utils/battle/damage/average';
import { reactionOffers } from '@/lib/utils/battle/reaction/offers';
import { applyResistance } from '@/lib/utils/battle/resistance';
import { countDownRoundEffects } from '@/lib/utils/battle/turn/effects';
import { bonusTargetCandidates } from '@/lib/utils/battle/view';
import { getAttackAbilityModifier } from '@/lib/utils/common/calculations';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    HEROES,
    packAbilities,
} from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';
import { coreActionCost } from '@/systems/d20/rules/actions/availability';
import { saveRollMode } from '@/systems/d20/rules/saves/roll-save';
import type { AbilityEvent } from '@/types/abilities';
import type { BattleAttack, BattleParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const ORC_UNITS = HEROES.rows('units')
    .filter((u) => u.raceId === 'orcs')
    .map((u) => ({
        key: u.slug,
        hp: Number(u.maxHp),
        ac: Number(u.armorClass),
        speed: Number(u.speed),
        abilities: packAbilities('units', u.slug),
        attacks: (u.attacks as BattleAttack[]).map((a) => ({
            ...a,
            attackBonus:
                a.attackBonus +
                Number(u.proficiencyBonus) +
                getAttackAbilityModifier(
                    u as unknown as Parameters<
                        typeof getAttackAbilityModifier
                    >[0],
                    a.type
                ),
        })),
    }));

const unitOf = (key: string) => {
    const u = ORC_UNITS.find((unit) => unit.key === key);

    if (!u) throw new Error(key);

    return u;
};

const orc = (
    key: string,
    id: string,
    over: { side?: ParticipantSide; hp?: number } = {}
): BattleParticipant => {
    const u = unitOf(key);

    const p = makeParticipant({
        id,
        side: over.side,
        hp: over.hp ?? u.hp,
        maxHp: u.hp,
        abilities: u.abilities.map((a) => resolved(a, { type: 'unit', id })),
    });

    return {
        ...p,
        combatStats: {
            ...p.combatStats,
            armorClass: u.ac,
            speed: u.speed,
        },
        battleData: {
            ...p.battleData,
            attacks: u.attacks.map((a, i) => ({
                id: `atk${i}`,
                name: a.name,
                type:
                    a.type === 'ranged' ? AttackType.RANGED : AttackType.MELEE,
                attackBonus: a.attackBonus,
                damageDice: a.damageDice,
                damageType: a.damageType,
            })),
        },
    };
};

const foe = (id = 'foe', hp = 200): BattleParticipant =>
    makeParticipant({ id, side: ParticipantSide.ENEMY, hp, maxHp: hp });

const run = (
    ps: BattleParticipant[],
    event: AbilityEvent,
    opts: { round?: number; rng?: Rng } = {}
) =>
    runAbilities(ps, event, {
        rules: DEFAULT_RULES,
        round: opts.round ?? 1,
        rng: opts.rng ?? seq(0),
    });

const get = (ps: BattleParticipant[], id: string) => {
    const p = ps.find((x) => x.basicInfo.id === id);

    if (!p) throw new Error(id);

    return p;
};

const melee = (ps: BattleParticipant[], id: string) =>
    collectModifiers(ps, id, { damage: { kind: 'melee' } }).flat;

const ranged = (ps: BattleParticipant[], id: string) =>
    collectModifiers(ps, id, { damage: { kind: 'ranged' } }).flat;

const armor = (ps: BattleParticipant[], id: string, base = 14) =>
    statWithModifiers(ps, id, 'armor', base);

const hasMarker = (p: BattleParticipant, key: string) =>
    p.battleData.activeEffects.some((e) =>
        e.effects.some((m) => m.type === key)
    );

const moved = (id: string, forced = false): AbilityEvent => ({
    type: 'moved',
    actorId: id,
    targetId: id,
    forced,
});

const hit = (
    actorId: string,
    targetId: string,
    attackKind: 'melee' | 'ranged' = 'melee',
    damage = 10
): AbilityEvent => ({ type: 'hit', actorId, targetId, attackKind, damage });

const abilityIds = (key: string) => unitOf(key).abilities.map((a) => a.id);

describe('orc units: data', () => {
    it('there are 21 units and every ability passes AbilitySchema', () => {
        expect(ORC_UNITS).toHaveLength(21);

        for (const u of ORC_UNITS)
            for (const a of u.abilities)
                expect(
                    AbilitySchema.safeParse(a).success,
                    `${u.key}/${a.id}`
                ).toBe(true);
    });

    it('ids are unique inside a unit and every description is non-empty', () => {
        for (const u of ORC_UNITS) {
            const ids = u.abilities.map((a) => a.id);

            expect(new Set(ids).size, u.key).toBe(ids.length);

            for (const a of u.abilities)
                expect(a.description, `${u.key}/${a.id}`).toBeTruthy();
        }
    });
});

describe('Boiling Blood', () => {
    const BONUS: Array<[string, number]> = [
        ['orcs-goblin', 2],
        ['orcs-goblin-trapper', 2],
        ['orcs-goblin-witch-doctor', 2],
        ['orcs-centaur', 2],
        ['orcs-centaur-nomad', 2],
        ['orcs-centaur-marauder', 2],
        ['orcs-warrior', 2],
        ['orcs-mauler', 2],
        ['orcs-warmonger', 2],
        ['orcs-shaman', 2],
        ['orcs-sky-daughter', 3],
        ['orcs-earth-daughter', 3],
        ['orcs-slayer', 3],
        ['orcs-executioner', 3],
        ['orcs-chieftain', 3],
        ['orcs-cyclops', 4],
        ['orcs-untamed-cyclops', 5],
        ['orcs-bloodeyed-cyclops', 5],
    ];

    it('every non-wyvern orc has it and the tier bonus matches the book (+2/+3/+4/+5)', () => {
        const withIt = ORC_UNITS.filter((u) =>
            abilityIds(u.key).includes('unit-boiling-blood')
        ).map((u) => u.key);

        expect(withIt.sort()).toEqual(BONUS.map(([k]) => k).sort());
    });

    it.each(BONUS)(
        '%s: a voluntary move grants +%i melee damage and the same AC, not ranged damage',
        (key, n) => {
            const ps = [orc(key, 'o'), foe()];

            expect(melee(ps, 'o')).toBe(0);

            const out = run(ps, moved('o')).participants;

            expect(melee(out, 'o')).toBe(n);
            expect(ranged(out, 'o')).toBe(0);
            expect(armor(out, 'o')).toBe(14 + n);
            expect(melee(out, 'foe')).toBe(0);
        }
    );

    it('a forced move or any other event does not trigger it', () => {
        const ps = [orc('orcs-goblin', 'o'), foe()];

        expect(melee(run(ps, moved('o', true)).participants, 'o')).toBe(0);
        expect(melee(run(ps, hit('o', 'foe')).participants, 'o')).toBe(0);
        expect(
            melee(
                run(ps, { type: 'turnStart', actorId: 'o' }).participants,
                'o'
            )
        ).toBe(0);
    });

    it('only the mover benefits: another unit moving does nothing', () => {
        const ps = [orc('orcs-goblin', 'o'), orc('orcs-warrior', 'w'), foe()];

        const out = run(ps, moved('o')).participants;

        expect(melee(out, 'w')).toBe(0);
        expect(melee(out, 'o')).toBe(2);
    });

    it('fires once per turn: a second move does not stack, a new turn refreshes it', () => {
        let ps = [orc('orcs-goblin', 'o'), foe()];

        const first = run(ps, moved('o'));

        expect(first.fired).toHaveLength(1);
        ps = first.participants;

        const second = run(ps, moved('o'));

        expect(second.fired).toHaveLength(0);
        expect(melee(second.participants, 'o')).toBe(2);

        ps = run(second.participants, {
            type: 'turnStart',
            actorId: 'o',
        }).participants;

        const third = run(ps, moved('o'));

        expect(third.fired).toHaveLength(1);
        expect(melee(third.participants, 'o')).toBe(2);
    });

    it('the timed effects last 1 round', () => {
        const out = run(
            [orc('orcs-goblin', 'o'), foe()],
            moved('o')
        ).participants;

        const effects = get(out, 'o').battleData.activeEffects;

        expect(effects).toHaveLength(2);
        expect(effects.map((e) => e.duration)).toEqual([1, 1]);
    });
});

describe('Boiling Blood in a real move and turn cycle', () => {
    const map: BattleMapConfig = {
        cols: 10,
        rows: 5,
        background: null,
        opacity: 0.3,
    };

    const placed = (p: BattleParticipant, x: number, y: number) => ({
        ...p,
        battleData: { ...p.battleData, position: { x, y } },
    });

    const start = () => {
        const base = context({
            participants: [
                placed(orc('orcs-goblin', 'hero'), 0, 0),
                placed(foe('gob'), 9, 4),
            ],
        });

        return { ...base, meta: { ...base.meta, map } };
    };

    it('walking grants the bonuses; staying put does not', () => {
        const walked = moveMutation(start(), {
            participantId: 'hero',
            to: { x: 3, y: 2 },
        });

        expect(melee(walked.participants, 'hero')).toBe(2);
        expect(armor(walked.participants, 'hero')).toBe(16);

        const still = moveMutation(
            { ...start(), isDM: true },
            { participantId: 'hero', to: { x: 0, y: 0 }, free: true }
        );

        expect(melee(still.participants, 'hero')).toBe(0);
    });

    it("lasts through the unit's next turn (book: until its start) and is gone once that turn ends", () => {
        const walked = moveMutation(start(), {
            participantId: 'hero',
            to: { x: 3, y: 2 },
        });

        const present = (ps: BattleParticipant[]) => melee(ps, 'hero');

        let ctx = { ...start(), participants: walked.participants };

        const step = () => {
            const out = nextTurnMutation(ctx);

            ctx = {
                ...ctx,
                participants: out.participants,
                scene: {
                    ...ctx.scene,
                    ...out.scene,
                    sceneState: out.scene?.sceneState ?? undefined,
                },
            };

            return {
                round: ctx.scene.round,
                turn: ctx.scene.turnIndex,
                bonus: present(ctx.participants),
            };
        };

        const trail = [step(), step(), step(), step()];

        expect(trail).toEqual([
            { round: 1, turn: 1, bonus: 2 },
            { round: 2, turn: 0, bonus: 2 },
            { round: 2, turn: 1, bonus: 0 },
            { round: 3, turn: 0, bonus: 0 },
        ]);
    });
});

describe('Rage (once per battle)', () => {
    const died = (actorId: string, targetId: string): AbilityEvent => ({
        type: 'kill',
        actorId,
        targetId,
    });

    const squad = () => [
        orc('orcs-warrior', 'w'),
        orc('orcs-goblin', 'g'),
        orc('orcs-goblin-trapper', 't'),
        foe(),
    ];

    const adv = (ps: BattleParticipant[], id: string) =>
        collectModifiers(ps, id, { flag: 'advantage' }).flags;

    it('is on exactly the warrior, mauler and warmonger', () => {
        expect(
            ORC_UNITS.filter((u) =>
                abilityIds(u.key).includes('unit-ally-down-rage')
            ).map((u) => u.key)
        ).toEqual(['orcs-warrior', 'orcs-mauler', 'orcs-warmonger']);
    });

    it('an ally dying grants advantage on all attacks for 2 rounds', () => {
        const out = run(squad(), died('foe', 'g')).participants;

        expect(adv(out, 'w')).toMatchObject([{ attackKind: 'all' }]);
        expect(
            get(out, 'w').battleData.activeEffects.map((e) => e.duration)
        ).toEqual([2]);
        expect(adv(out, 'g')).toHaveLength(0);
        expect(adv(out, 'foe')).toHaveLength(0);
    });

    it('works only once per battle', () => {
        const first = run(squad(), died('foe', 'g'));

        const second = run(first.participants, died('foe', 't'), { round: 2 });

        expect(first.fired).toHaveLength(1);
        expect(second.fired).toHaveLength(0);
    });

    it('does not fire on its own death, an enemy death or a death with no killer side', () => {
        expect(run(squad(), died('foe', 'w')).fired).toHaveLength(0);
        expect(run(squad(), died('g', 'foe')).fired).toHaveLength(0);
    });
});

describe('Not One Step Back', () => {
    it('advantage on saves against charm and fear, nothing else', () => {
        const ps = [orc('orcs-warrior', 'w'), foe()];

        const mode = (conditions?: string[]) =>
            saveRollMode(get(ps, 'w'), 'wisdom', ps, {
                source: conditions && {
                    creatureType: undefined,
                    conditions,
                },
            }).mode;

        expect(mode(['frightened'])).toBe('advantage');
        expect(mode(['charmed'])).toBe('advantage');
        expect(mode(['poisoned'])).toBe('normal');
        expect(mode()).toBe('normal');
    });

    it('is on the warrior, mauler and warmonger only', () => {
        expect(
            ORC_UNITS.filter((u) =>
                abilityIds(u.key).includes('unit-no-step-back')
            ).map((u) => u.key)
        ).toEqual(['orcs-warrior', 'orcs-mauler', 'orcs-warmonger']);
    });
});

describe('Knockdown (Charge, Shield Bash, Club Smash)', () => {
    const KNOCKERS = [
        'orcs-centaur-marauder',
        'orcs-warmonger',
        'orcs-cyclops',
        'orcs-untamed-cyclops',
    ];

    it('is on exactly the marauder, warmonger and the two armed cyclopes', () => {
        expect(
            ORC_UNITS.filter((u) =>
                abilityIds(u.key).includes('unit-knockdown')
            ).map((u) => u.key)
        ).toEqual(KNOCKERS);
    });

    it.each(KNOCKERS)(
        '%s: a melee hit knocks prone for 1 round with a 25% chance',
        (key) => {
            const ps = [orc(key, 'o'), foe()];

            const knocked = run(ps, hit('o', 'foe'), { rng: seq(0.24) });

            expect(
                hasCondition(get(knocked.participants, 'foe'), 'prone')
            ).toBe(true);
            expect(
                get(knocked.participants, 'foe').battleData.activeEffects[0]
                    .duration
            ).toBe(1);

            const missed = run(ps, hit('o', 'foe'), { rng: seq(0.25) });

            expect(hasCondition(get(missed.participants, 'foe'), 'prone')).toBe(
                false
            );
        }
    );

    it.each(['orcs-centaur-marauder', 'orcs-cyclops', 'orcs-untamed-cyclops'])(
        '%s: a ranged hit (bow, boulder) never knocks prone',
        (key) => {
            const out = run([orc(key, 'o'), foe()], hit('o', 'foe', 'ranged'), {
                rng: seq(0),
            });

            expect(hasCondition(get(out.participants, 'foe'), 'prone')).toBe(
                false
            );
        }
    );

    it('a hit taken by the unit or an ally of it does not knock anyone', () => {
        const ps = [orc('orcs-warmonger', 'o'), foe()];

        expect(
            run(ps, hit('foe', 'o'), { rng: seq(0) }).participants.some((p) =>
                hasCondition(p, 'prone')
            )
        ).toBe(false);
    });
});

describe('Knockdown in a real attack', () => {
    const swing = async (attackId: string, damageRolls: number[], rng: Rng) => {
        const ps = [orc('orcs-centaur-marauder', 'o'), foe()];

        return attackMutation(
            context({ participants: ps, rng }),
            attackBodySchema.parse({
                attackerId: 'o',
                targetId: 'foe',
                attackId,
                d20Roll: 15,
                damageRolls,
            })
        );
    };

    it('a spear hit can knock the target prone, a bow hit never does', async () => {
        const spear = await swing('atk0', [3, 4], seq(0.1));

        expect(hasCondition(get(spear.participants, 'foe'), 'prone')).toBe(
            true
        );

        const bow = await swing('atk1', [4], seq(0.1));

        expect(hpOf(bow.participants, 'foe')).toBeLessThan(200);
        expect(hasCondition(get(bow.participants, 'foe'), 'prone')).toBe(false);
    });
});

describe('Assault (double strike, mauler)', () => {
    const attacked = (phase: 'before' | 'after'): AbilityEvent => ({
        type: 'attack',
        phase,
        actorId: 'o',
        targetId: 'foe',
        attackKind: 'melee',
    });

    const spent = () => {
        const p = orc('orcs-mauler', 'o');

        return {
            ...p,
            actionFlags: { ...p.actionFlags, hasUsedAction: true },
        };
    };

    it('a 30% chance after an attack gives back the action, once per turn', () => {
        const lucky = run([spent(), foe()], attacked('after'), {
            rng: seq(0.29),
        });

        expect(get(lucky.participants, 'o').actionFlags.hasUsedAction).toBe(
            false
        );

        const spentAgain = lucky.participants.map((p) =>
            p.basicInfo.id === 'o'
                ? {
                      ...p,
                      actionFlags: { ...p.actionFlags, hasUsedAction: true },
                  }
                : p
        );

        const sameTurn = run(spentAgain, attacked('after'), { rng: seq(0.1) });

        expect(sameTurn.fired).toHaveLength(0);

        const nextTurn = run(
            run(spentAgain, { type: 'turnStart', actorId: 'o' }).participants,
            attacked('after'),
            { rng: seq(0.1) }
        );

        expect(nextTurn.fired).toHaveLength(1);
    });

    it('does not fire on 30%+ rolls or before the attack', () => {
        const ps = [spent(), foe()];

        expect(
            run(ps, attacked('after'), { rng: seq(0.3) }).fired
        ).toHaveLength(0);
        expect(run(ps, attacked('before'), { rng: seq(0) }).fired).toHaveLength(
            0
        );
    });
});

const keyOf = (id: string, abilityId: string) => `unit:${id}:${abilityId}`;

const act = (
    ps: BattleParticipant[],
    id: string,
    abilityId: string,
    targetIds: string[] = [],
    opts: { round?: number; rng?: Rng; type?: 'action' | 'bonusAction' } = {}
) =>
    run(
        ps,
        {
            type: opts.type ?? 'action',
            actorId: id,
            abilityKey: keyOf(id, abilityId),
            targetIds,
        },
        opts
    );

const hpOf = (ps: BattleParticipant[], id: string) =>
    get(ps, id).combatStats.currentHp;

const avgOf = (ps: BattleParticipant[], id: string) =>
    averageAttackDamage(
        get(ps, id),
        get(ps, id).battleData.attacks[0],
        DEFAULT_RULES,
        ps
    ).total;

describe('Ancestral Power (shaman, sky and earth daughters)', () => {
    const SHAMANS = ['orcs-shaman', 'orcs-sky-daughter', 'orcs-earth-daughter'];

    it.each(SHAMANS)(
        '%s: a hit adds 2d8 psychic damage on the target',
        (key) => {
            const ps = [orc(key, 'o'), foe()];

            expect(
                hpOf(
                    run(ps, hit('o', 'foe'), { rng: seq(0) }).participants,
                    'foe'
                )
            ).toBe(198);
            expect(
                hpOf(
                    run(ps, hit('o', 'foe'), { rng: seq(0.999) }).participants,
                    'foe'
                )
            ).toBe(184);
        }
    );

    it('hits taken by the unit do not trigger it', () => {
        const ps = [orc('orcs-shaman', 'o'), foe()];

        expect(
            hpOf(run(ps, hit('foe', 'o'), { rng: seq(0) }).participants, 'foe')
        ).toBe(200);
    });
});

describe('Sacrifice (sky and earth daughters)', () => {
    const killed = (actorId: string, targetId: string): AbilityEvent => ({
        type: 'kill',
        actorId,
        targetId,
    });

    it('killing a creature grants advantage on attacks until the end of the next turn', () => {
        const ps = [orc('orcs-sky-daughter', 'o'), foe()];

        const out = run(ps, killed('o', 'foe')).participants;

        expect(
            collectModifiers(out, 'o', { flag: 'advantage' }).flags
        ).toHaveLength(1);
        expect(get(out, 'o').battleData.activeEffects[0].duration).toBe(1);
    });

    it('an ally or an enemy killing something does not trigger it', () => {
        const ps = [
            orc('orcs-sky-daughter', 'o'),
            orc('orcs-warrior', 'w'),
            foe(),
        ];

        expect(run(ps, killed('w', 'foe')).fired).toHaveLength(0);
        expect(run(ps, killed('foe', 'w')).fired).toHaveLength(0);
    });
});

describe('Wrath of the Sky (sky daughter)', () => {
    const foes = ['f1', 'f2', 'f3', 'f4'].map((id) => foe(id));

    const cast = (
        ids: string[],
        round = 1,
        ps = [orc('orcs-sky-daughter', 'sky'), ...foes]
    ) =>
        abilityActionMutation(
            context({
                participants: ps,
                scene: { ...context().scene, round },
                rng: seq(0),
            }),
            {
                participantId: 'sky',
                abilityKey: keyOf('sky', 'unit-sky-wrath'),
                targetParticipantIds: ids,
            }
        );

    it('strikes up to three targets for 130% of the attack, a fourth target is rejected', async () => {
        const ps = [orc('orcs-sky-daughter', 'sky'), ...foes];

        const out = await cast(['f1', 'f2', 'f3'], 1, ps);

        const expected = Math.floor((avgOf(ps, 'sky') * 130) / 100);

        expect(expected).toBeGreaterThan(0);

        for (const id of ['f1', 'f2', 'f3'])
            expect(hpOf(out.participants, id)).toBe(200 - expected);

        expect(hpOf(out.participants, 'f4')).toBe(200);

        await expect(cast(['f1', 'f2', 'f3', 'f4'])).rejects.toThrow(
            expect.objectContaining({ code: 'invalid_target' })
        );
    });

    it('has a 3-round cooldown', async () => {
        const first = await cast(['f1']);

        const sky = get(first.participants, 'sky');

        const ability = sky.battleData.resolvedAbilities.find(
            (a) => a.id === 'unit-sky-wrath'
        );

        if (!ability) throw new Error('unit-sky-wrath');

        expect([2, 3, 4].map((r) => withinLimits(sky, ability, r))).toEqual([
            false,
            false,
            false,
        ]);
        expect(withinLimits(sky, ability, 5)).toBe(true);
    });
});

describe('Exhaustion (earth daughter)', () => {
    it('a hit lowers the target damage by 15% for 2 rounds', () => {
        const ps = [orc('orcs-earth-daughter', 'o'), foe()];

        const out = run(ps, hit('o', 'foe')).participants;

        expect(
            collectModifiers(out, 'foe', { damage: { kind: 'melee' } }).percent
        ).toBe(-15);
        expect(
            collectModifiers(out, 'foe', { damage: { kind: 'ranged' } }).percent
        ).toBe(-15);
        expect(
            collectModifiers(out, 'o', { damage: { kind: 'melee' } }).percent
        ).toBe(0);
        expect(get(out, 'foe').battleData.activeEffects[0].duration).toBe(2);
    });
});

describe("Commander's Example (slayer, chieftain)", () => {
    it.each(['orcs-slayer', 'orcs-chieftain'])(
        '%s: +30 ft speed in the first round only',
        (key) => {
            const ps = [orc(key, 'o'), foe()];

            const out = run(ps, { type: 'battleStart' }).participants;

            expect(statWithModifiers(out, 'o', 'speed', 30)).toBe(60);
            expect(statWithModifiers(out, 'foe', 'speed', 30)).toBe(30);
            expect(get(out, 'o').battleData.activeEffects[0].duration).toBe(1);

            const next = countDownRoundEffects(get(out, 'o'));

            expect(
                statWithModifiers(
                    out.map((p) => (p.basicInfo.id === 'o' ? next : p)),
                    'o',
                    'speed',
                    30
                )
            ).toBe(30);
        }
    );
});

describe("Commander's Example over real turns", () => {
    it('the +30 ft is there for the whole first round and gone when round 2 starts', () => {
        const started = run([orc('orcs-slayer', 'hero'), foe('gob')], {
            type: 'battleStart',
        }).participants;

        let ctx = { ...context({ participants: started }) };

        const speed = () =>
            statWithModifiers(ctx.participants, 'hero', 'speed', 30);

        const trail: Array<[number, number, number]> = [[1, 0, speed()]];

        for (let i = 0; i < 3; i++) {
            const out = nextTurnMutation(ctx);

            ctx = {
                ...ctx,
                participants: out.participants,
                scene: {
                    ...ctx.scene,
                    ...out.scene,
                    sceneState: out.scene?.sceneState ?? undefined,
                },
            };
            trail.push([ctx.scene.round, ctx.scene.turnIndex, speed()]);
        }

        expect(trail).toEqual([
            [1, 0, 60],
            [1, 1, 60],
            [2, 0, 30],
            [2, 1, 30],
        ]);
    });
});

describe('Martial Advantage (slayer, chieftain)', () => {
    const beforeAttack: AbilityEvent = {
        type: 'attack',
        phase: 'before',
        actorId: 'o',
        targetId: 'foe',
        attackKind: 'melee',
    };

    const map: BattleMapConfig = {
        cols: 10,
        rows: 5,
        background: null,
        opacity: 0.3,
    };

    const at = (p: BattleParticipant, x: number, y: number) => ({
        ...p,
        battleData: { ...p.battleData, position: { x, y } },
    });

    const fire = (ps: BattleParticipant[]) =>
        runAbilities(ps, beforeAttack, {
            rules: DEFAULT_RULES,
            round: 1,
            rng: seq(0),
            map,
        });

    const rolls = (r: ReturnType<typeof fire>) =>
        (r.actionModifiers.o ?? []).flatMap((e) =>
            e.kind === 'damageBonus' && e.roll ? [e.roll] : []
        );

    it('+2d6 on the attack when an ally stands next to the target', () => {
        const withAlly = [
            at(orc('orcs-slayer', 'o'), 0, 0),
            at(orc('orcs-warrior', 'w'), 4, 1),
            at(foe(), 4, 0),
        ];

        expect(rolls(fire(withAlly))).toEqual(['2d6']);
    });

    it('nothing when no ally is next to the target, or only the enemy is', () => {
        const alone = [
            at(orc('orcs-slayer', 'o'), 0, 0),
            at(orc('orcs-warrior', 'w'), 8, 4),
            at(foe(), 4, 0),
        ];

        expect(rolls(fire(alone))).toEqual([]);
    });

    it('once per turn: the second attack gets nothing until the next turn start', () => {
        const ps = [
            at(orc('orcs-slayer', 'o'), 0, 0),
            at(orc('orcs-warrior', 'w'), 4, 1),
            at(foe(), 4, 0),
        ];

        const first = fire(ps);

        const second = fire(first.participants);

        expect(rolls(second)).toEqual([]);

        const reset = runAbilities(
            first.participants,
            { type: 'turnStart', actorId: 'o' },
            {
                rules: DEFAULT_RULES,
                round: 2,
                rng: seq(0),
                map,
            }
        );

        expect(rolls(fire(reset.participants))).toEqual(['2d6']);
    });
});

describe('Leadership (slayer)', () => {
    const squad = () => [
        orc('orcs-slayer', 'o'),
        orc('orcs-warrior', 'w'),
        foe(),
    ];

    it('gives every ally +1d4 to attacks and saves for 3 rounds, once per battle', () => {
        const out = act(squad(), 'o', 'unit-leadership', [], {
            type: 'bonusAction',
        });

        for (const id of ['o', 'w']) {
            expect(
                collectModifiers(out.participants, id, {
                    stat: 'attackBonus',
                }).rolls.map((r) => r.dice)
            ).toEqual(['1d4']);
            expect(
                collectModifiers(out.participants, id, {
                    stat: 'savingThrow',
                }).rolls.map((r) => r.dice)
            ).toEqual(['1d4']);
        }

        expect(
            collectModifiers(out.participants, 'foe', { stat: 'attackBonus' })
                .rolls
        ).toHaveLength(0);
        expect(
            get(out.participants, 'w').battleData.activeEffects.map(
                (e) => e.duration
            )
        ).toEqual([3, 3]);

        const again = act(out.participants, 'o', 'unit-leadership', [], {
            type: 'bonusAction',
            round: 5,
        });

        expect(again.fired).toHaveLength(0);
    });
});

describe('Order (chieftain)', () => {
    const order = (ps: BattleParticipant[], targetId: string) =>
        bonusActionMutation(context({ participants: ps, rng: seq(0) }), {
            participantId: 'o',
            abilityKey: keyOf('o', 'unit-war-order'),
            targetParticipantIds: [targetId],
        });

    it('an ally adds 1d6 to its attacks until the end of its next turn; the picker offers allies only', async () => {
        const ps = [
            orc('orcs-chieftain', 'o'),
            orc('orcs-warrior', 'w'),
            foe(),
        ];

        const out = await order(ps, 'w');

        expect(
            collectModifiers(out.participants, 'w', {
                stat: 'attackBonus',
            }).rolls.map((r) => r.dice)
        ).toEqual(['1d6']);
        expect(
            collectModifiers(out.participants, 'o', { stat: 'attackBonus' })
                .rolls
        ).toHaveLength(0);

        const ability = get(ps, 'o').battleData.resolvedAbilities.find(
            (a) => a.id === 'unit-war-order'
        );

        if (!ability) throw new Error('unit-war-order');

        expect(
            bonusTargetCandidates(
                ability,
                ps.filter((p) => p.basicInfo.side === ParticipantSide.ALLY),
                ps.filter((p) => p.basicInfo.side === ParticipantSide.ENEMY),
                get(ps, 'o')
            ).map((p) => p.basicInfo.id)
        ).toEqual(['o', 'w']);
    });
});

describe('Parry (slayer, chieftain)', () => {
    const attacked = (
        attackKind: 'melee' | 'ranged',
        targetId = 'o'
    ): AbilityEvent => ({
        type: 'reaction',
        on: 'hitAgainst',
        reactorId: 'o',
        actorId: 'foe',
        targetId,
        attackKind,
    });

    const armorBonus = (r: ReturnType<typeof run>, id: string): number =>
        (r.actionModifiers[id] ?? []).reduce(
            (n, e) =>
                n +
                (e.kind === 'modifyStat' && e.stat === 'armor'
                    ? (e.flat as number)
                    : 0),
            0
        );

    it.each(['orcs-slayer', 'orcs-chieftain'])(
        '%s: +3 AC against one melee hit, only for this attack',
        (key) => {
            const ps = [orc(key, 'o'), foe()];

            const r = run(ps, attacked('melee'));

            expect(armorBonus(r, 'o')).toBe(3);
            expect(armor(r.participants, 'o')).toBe(14);
        }
    );

    it('does not answer ranged attacks or attacks on someone else', () => {
        const ps = [orc('orcs-slayer', 'o'), orc('orcs-warrior', 'w'), foe()];

        expect(armorBonus(run(ps, attacked('ranged')), 'o')).toBe(0);
        expect(armorBonus(run(ps, attacked('melee', 'w')), 'o')).toBe(0);
    });

    it('is offered as a reaction to melee hits on the unit only', () => {
        const ps = [orc('orcs-slayer', 'o'), orc('orcs-warrior', 'w'), foe()];

        const offer = (targetId: string, attackKind: AttackType) =>
            reactionOffers({
                info: {
                    on: 'hitAgainst',
                    attackerId: 'foe',
                    targetId,
                    attackKind,
                },
                participants: ps,
                spells: new Map(),
                rules: DEFAULT_RULES,
                map: null,
                round: 1,
                dmUserIds: null,
            }).flatMap((o) =>
                o.options.map((x) => `${o.reactorId}:${x.label}`)
            );

        expect(offer('o', AttackType.MELEE)).toEqual(['o:Парирування']);
        expect(offer('o', AttackType.RANGED)).toEqual([]);
        expect(offer('w', AttackType.MELEE)).toEqual([]);
    });
});

describe('Interception (warmonger)', () => {
    const map: BattleMapConfig = {
        cols: 12,
        rows: 5,
        background: null,
        opacity: 0.3,
    };

    const at = (p: BattleParticipant, x: number) => ({
        ...p,
        battleData: { ...p.battleData, position: { x, y: 2 } },
    });

    const world = (allyX: number) => [
        at(orc('orcs-warmonger', 'm'), 4),
        at(orc('orcs-warrior', 'w'), allyX),
        at(foe(), 6),
    ];

    const offers = (ps: BattleParticipant[], targetId: string) =>
        reactionOffers({
            info: {
                on: 'hitAgainst',
                attackerId: 'foe',
                targetId,
                attackKind: AttackType.MELEE,
            },
            participants: ps,
            spells: new Map(),
            rules: DEFAULT_RULES,
            map,
            round: 1,
            dmUserIds: null,
        }).map((o) => o.reactorId);

    it('is offered when an ally within 5 ft is hit, not for a farther ally or for itself', () => {
        expect(offers(world(5), 'w')).toEqual(['m']);
        expect(offers(world(9), 'w')).toEqual([]);
        expect(offers(world(5), 'm')).toEqual([]);
    });

    it('raises the ally AC by 2 against that attack', () => {
        const ps = world(5);

        const r = run(ps, {
            type: 'reaction',
            on: 'hitAgainst',
            reactorId: 'm',
            actorId: 'foe',
            targetId: 'w',
            attackKind: 'melee',
        });

        expect(r.actionModifiers.w).toMatchObject([
            { kind: 'modifyStat', stat: 'armor', flat: 2 },
        ]);
        expect(r.actionModifiers.m).toBeUndefined();
        expect(armor(r.participants, 'w')).toBe(14);
    });
});

describe('Aura of Dread (executioner)', () => {
    it('applies -1 morale to the enemies chosen at the start of the turn only', () => {
        const ps = [orc('orcs-executioner', 'k'), foe('f1'), foe('f2')].map(
            (p) => withCourage(p, 0)
        );

        const [aura] = areaAuras(get(ps, 'k'));

        expect(aura.target).toBe('nearbyEnemies');

        const zoned = applyAuraZone(ps, get(ps, 'k'), aura, ['f1'], 1);

        const courageOf = (id: string) =>
            scaleValue(get(zoned, id), 'courage', zoned).value;

        expect(courageOf('f1')).toBe(-1);
        expect(courageOf('f2')).toBe(0);
        expect(courageOf('k')).toBe(0);
    });
});

describe("Commander's Aura (chieftain)", () => {
    it('gives nearby allies +2 to saving throws and to ability checks', () => {
        const ps = [
            orc('orcs-chieftain', 'c'),
            orc('orcs-warrior', 'a'),
            orc('orcs-goblin', 'far'),
            foe(),
        ];

        let zoned = ps;

        for (const aura of areaAuras(get(ps, 'c')))
            zoned = applyAuraZone(zoned, get(zoned, 'c'), aura, ['a'], 1);

        expect(areaAuras(get(ps, 'c')).map((a) => a.target)).toEqual([
            'nearbyAllies',
            'nearbyAllies',
        ]);
        expect(collectModifiers(zoned, 'a', { stat: 'savingThrow' }).flat).toBe(
            2
        );
        expect(collectModifiers(zoned, 'a', { stat: 'checkBonus' }).flat).toBe(
            2
        );
        expect(
            collectModifiers(zoned, 'far', { stat: 'savingThrow' }).flat
        ).toBe(0);
        expect(
            collectModifiers(zoned, 'foe', { stat: 'savingThrow' }).flat
        ).toBe(0);
    });
});

describe('Terrify and Execution (executioner)', () => {
    const swing = (ps: BattleParticipant[], rng: Rng, round = 1) =>
        run(ps, hit('k', 'foe'), { rng, round });

    it('a hit makes the target frightened for 1 round unless it passes the DC 16 Wisdom save', () => {
        const ps = [orc('orcs-executioner', 'k'), foe()];

        const failed = swing(ps, seq(0));

        expect(
            hasCondition(get(failed.participants, 'foe'), 'frightened')
        ).toBe(true);
        expect(
            get(failed.participants, 'foe').battleData.activeEffects[0].duration
        ).toBe(1);

        const saved = swing(ps, seq(0.99));

        expect(hasCondition(get(saved.participants, 'foe'), 'frightened')).toBe(
            false
        );
    });

    it('once per round', () => {
        const ps = [orc('orcs-executioner', 'k'), foe()];

        const first = swing(ps, seq(0.99));

        expect(swing(first.participants, seq(0)).fired).toHaveLength(0);
        expect(swing(first.participants, seq(0), 2).fired).toHaveLength(0);

        const next = run(
            first.participants,
            { type: 'roundStart' },
            { round: 2 }
        );

        expect(swing(next.participants, seq(0), 2).fired).toHaveLength(1);
    });

    it('Execution adds 2d12 against frightened targets only', () => {
        const ps = [orc('orcs-executioner', 'k'), foe()];

        const before: AbilityEvent = {
            type: 'attack',
            phase: 'before',
            actorId: 'k',
            targetId: 'foe',
            attackKind: 'melee',
        };

        const rolls = (p: BattleParticipant[]) =>
            (run(p, before).actionModifiers.k ?? []).flatMap((e) =>
                e.kind === 'damageBonus' && e.roll ? [e.roll] : []
            );

        expect(rolls(ps)).toEqual([]);
        expect(rolls(swing(ps, seq(0)).participants)).toEqual(['2d12']);
    });
});

describe('Fortitude (executioner)', () => {
    it('the first hit of the turn is reduced by 6, later ones are not, small hits go to 0', () => {
        const ps = [orc('orcs-executioner', 'k'), foe()];

        const target = get(ps, 'k');

        const first = applyResistance(target, 20, 'slashing', {
            rules: DEFAULT_RULES,
            participants: ps,
        });

        expect(first.finalDamage).toBe(14);
        expect(first.perTurnSpent).toBe(true);

        const second = applyResistance(target, 20, 'slashing', {
            rules: DEFAULT_RULES,
            participants: ps,
            perTurnSpent: true,
        });

        expect(second.finalDamage).toBe(20);
        expect(
            applyResistance(target, 4, 'slashing', {
                rules: DEFAULT_RULES,
                participants: ps,
            }).finalDamage
        ).toBe(0);
    });
});

describe('Regeneration 6% (wyverns)', () => {
    const wyverns = ['orcs-wyvern', 'orcs-foul-wyvern'];

    it.each(wyverns)(
        '%s: restores 6% of max HP at the start of its own turn, capped at max',
        (key) => {
            const max = unitOf(key).hp;

            const ps = [orc(key, 'w', { hp: 50 }), foe()];

            const out = run(ps, {
                type: 'turnStart',
                actorId: 'w',
            }).participants;

            expect(hpOf(out, 'w')).toBe(50 + Math.floor((max * 6) / 100));

            const full = run([orc(key, 'w'), foe()], {
                type: 'turnStart',
                actorId: 'w',
            }).participants;

            expect(hpOf(full, 'w')).toBe(max);
        }
    );

    it("does not heal on another unit's turn or after death", () => {
        const ps = [orc('orcs-wyvern', 'w', { hp: 50 }), foe()];

        expect(
            hpOf(
                run(ps, { type: 'turnStart', actorId: 'foe' }).participants,
                'w'
            )
        ).toBe(50);

        const dead = [
            {
                ...orc('orcs-wyvern', 'w', { hp: 0 }),
                combatStats: {
                    ...orc('orcs-wyvern', 'w').combatStats,
                    currentHp: 0,
                    status: 'dead' as const,
                },
            },
            foe(),
        ];

        expect(
            hpOf(
                run(dead, { type: 'turnStart', actorId: 'w' }).participants,
                'w'
            )
        ).toBe(0);
    });
});

describe('Grab (wyverns, paokai)', () => {
    it.each(['orcs-wyvern', 'orcs-foul-wyvern', 'orcs-paokai'])(
        '%s: a hit has a 30% chance to grapple for 2 rounds with the escape DC',
        (key) => {
            const ps = [orc(key, 'w'), foe()];

            const grabbed = run(ps, hit('w', 'foe'), { rng: seq(0.29) });

            const effect = get(
                grabbed.participants,
                'foe'
            ).battleData.activeEffects.find(
                (e) => e.effects[0]?.type === 'grappled'
            );

            expect(effect?.duration).toBe(2);
            expect(effect?.escapeDc).toBe(key === 'orcs-wyvern' ? 16 : 17);
            expect(
                hasCondition(
                    get(
                        run(ps, hit('w', 'foe'), { rng: seq(0.3) })
                            .participants,
                        'foe'
                    ),
                    'grappled'
                )
            ).toBe(false);
        }
    );
});

describe('Wings (wyverns, paokai)', () => {
    const squad = (key: string) => [
        orc(key, 'w'),
        foe('f1'),
        foe('f2'),
        orc('orcs-goblin', 'ally'),
    ];

    it.each([
        ['orcs-wyvern', 16],
        ['orcs-foul-wyvern', 17],
        ['orcs-paokai', 17],
    ])(
        '%s: every enemy that fails the DC %i Strength save is knocked prone for 1 round',
        (key) => {
            const out = act(squad(key), 'w', 'unit-wing-buffet', [], {
                rng: seq(0),
            });

            for (const id of ['f1', 'f2'])
                expect(hasCondition(get(out.participants, id), 'prone')).toBe(
                    true
                );

            expect(hasCondition(get(out.participants, 'ally'), 'prone')).toBe(
                false
            );
            expect(
                get(out.participants, 'f1').battleData.activeEffects[0].duration
            ).toBe(1);

            const saved = act(squad(key), 'w', 'unit-wing-buffet', [], {
                rng: seq(0.99),
            });

            expect(hasCondition(get(saved.participants, 'f1'), 'prone')).toBe(
                false
            );
        }
    );

    it('is usable from the action bar with no target picked', async () => {
        const out = await abilityActionMutation(
            context({ participants: squad('orcs-wyvern'), rng: seq(0) }),
            {
                participantId: 'w',
                abilityKey: keyOf('w', 'unit-wing-buffet'),
            }
        );

        expect(hasCondition(get(out.participants, 'f1'), 'prone')).toBe(true);
    });

    it('has a 3-round cooldown', () => {
        const out = act(squad('orcs-wyvern'), 'w', 'unit-wing-buffet', [], {
            rng: seq(0),
        });

        expect(
            act(out.participants, 'w', 'unit-wing-buffet', [], { round: 3 })
                .fired
        ).toHaveLength(0);
        expect(
            act(out.participants, 'w', 'unit-wing-buffet', [], { round: 5 })
                .fired
        ).toHaveLength(1);
    });
});

describe('Poison immunity and Venomous Bite (foul wyvern)', () => {
    const poisoner = () =>
        makeParticipant({
            id: 'snake',
            side: ParticipantSide.ENEMY,
            abilities: [
                resolved(
                    {
                        trigger: { event: 'hit', role: 'attacker' },
                        effects: [
                            {
                                kind: 'applyCondition',
                                condition: 'poisoned',
                                duration: { rounds: 2 },
                                target: 'eventTarget',
                            },
                        ],
                    },
                    { type: 'unit', id: 'snake' }
                ),
            ],
        });

    it('takes no poison damage and cannot be poisoned; a plain wyvern can', () => {
        const foul = [orc('orcs-foul-wyvern', 'w'), poisoner()];

        expect(
            applyResistance(get(foul, 'w'), 30, 'poison', {
                rules: DEFAULT_RULES,
                participants: foul,
            }).finalDamage
        ).toBe(0);
        expect(
            applyResistance(get(foul, 'w'), 30, 'fire', {
                rules: DEFAULT_RULES,
                participants: foul,
            }).finalDamage
        ).toBe(30);

        const bitten = run(foul, hit('snake', 'w')).participants;

        expect(hasCondition(get(bitten, 'w'), 'poisoned')).toBe(false);

        const plain = [orc('orcs-wyvern', 'w'), poisoner()];

        expect(
            hasCondition(
                get(run(plain, hit('snake', 'w')).participants, 'w'),
                'poisoned'
            )
        ).toBe(true);
    });

    it('a hit leaves a 2d6 poison damage-over-time for 3 rounds', () => {
        const out = run(
            [orc('orcs-foul-wyvern', 'w'), foe()],
            hit('w', 'foe')
        ).participants;

        const dot = get(out, 'foe').battleData.activeEffects.find(
            (e) => e.dotDamage
        );

        expect(dot?.dotDamage).toMatchObject({ damageType: 'poison' });
        expect(dot?.dotDamage?.dice).toBe('2d6');
        expect(dot?.duration).toBe(3);
    });
});

describe('Blindsight (paokai)', () => {
    const blinder = () =>
        makeParticipant({
            id: 'b',
            side: ParticipantSide.ENEMY,
            abilities: [
                resolved(
                    {
                        trigger: { event: 'hit', role: 'attacker' },
                        effects: [
                            {
                                kind: 'applyCondition',
                                condition: 'blinded',
                                duration: { rounds: 2 },
                                target: 'eventTarget',
                            },
                        ],
                    },
                    { type: 'unit', id: 'b' }
                ),
            ],
        });

    it('senses 120 ft without sight and cannot be blinded; a wyvern can', () => {
        const ps = [orc('orcs-paokai', 'p'), blinder()];

        expect(
            collectModifiers(ps, 'p', { flag: 'sense' }).flags
        ).toMatchObject([{ sense: 'blindsight', range: 120 }]);
        expect(
            hasCondition(
                get(run(ps, hit('b', 'p')).participants, 'p'),
                'blinded'
            )
        ).toBe(false);
        expect(
            hasCondition(
                get(
                    run([orc('orcs-wyvern', 'p'), blinder()], hit('b', 'p'))
                        .participants,
                    'p'
                ),
                'blinded'
            )
        ).toBe(true);
    });
});

describe('Corpse Feast (paokai)', () => {
    const squad = () => [
        orc('orcs-paokai', 'p'),
        foe('f1'),
        foe('f2'),
        orc('orcs-goblin', 'g'),
    ];

    it('enemies failing the DC 16 Wisdom save are frightened for 2 rounds, once per battle', () => {
        const out = act(squad(), 'p', 'unit-corpse-feast', [], { rng: seq(0) });

        for (const id of ['f1', 'f2']) {
            expect(hasCondition(get(out.participants, id), 'frightened')).toBe(
                true
            );
            expect(
                get(out.participants, id).battleData.activeEffects[0].duration
            ).toBe(2);
        }

        expect(hasCondition(get(out.participants, 'g'), 'frightened')).toBe(
            false
        );

        const saved = act(squad(), 'p', 'unit-corpse-feast', [], {
            rng: seq(0.99),
        });

        expect(hasCondition(get(saved.participants, 'f1'), 'frightened')).toBe(
            false
        );
        expect(
            act(out.participants, 'p', 'unit-corpse-feast', [], {
                round: 9,
                rng: seq(0),
            }).fired
        ).toHaveLength(0);
    });
});

describe('Area actions: Lightning Breath, Crushing Blow', () => {
    const foes = ['f1', 'f2', 'f3', 'f4'].map((id) => foe(id));

    const cast = (key: string, abilityId: string, ids: string[], round = 1) => {
        const ps = [orc(key, 'o'), ...foes];

        return {
            ps,
            out: abilityActionMutation(
                context({
                    participants: ps,
                    scene: { ...context().scene, round },
                    rng: seq(0),
                }),
                {
                    participantId: 'o',
                    abilityKey: keyOf('o', abilityId),
                    targetParticipantIds: ids,
                }
            ),
        };
    };

    it('Lightning Breath hits up to 3 targets for 150% of the attack; a 4th target is rejected', async () => {
        const { ps, out } = cast('orcs-paokai', 'unit-lightning-breath', [
            'f1',
            'f2',
            'f3',
        ]);

        const done = await out;

        const dmg = Math.floor((avgOf(ps, 'o') * 150) / 100);

        expect(dmg).toBeGreaterThan(0);

        for (const id of ['f1', 'f2', 'f3'])
            expect(hpOf(done.participants, id)).toBe(200 - dmg);

        expect(hpOf(done.participants, 'f4')).toBe(200);

        await expect(
            cast('orcs-paokai', 'unit-lightning-breath', [
                'f1',
                'f2',
                'f3',
                'f4',
            ]).out
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });

    it('Crushing Blow deals 60% of the attack to up to 3 targets and knocks them prone for 1 round', async () => {
        const { ps, out } = cast('orcs-untamed-cyclops', 'unit-ground-slam', [
            'f1',
            'f2',
            'f3',
        ]);

        const done = await out;

        const dmg = Math.floor((avgOf(ps, 'o') * 60) / 100);

        for (const id of ['f1', 'f2', 'f3']) {
            expect(hpOf(done.participants, id)).toBe(200 - dmg);
            expect(hasCondition(get(done.participants, id), 'prone')).toBe(
                true
            );
        }

        expect(hasCondition(get(done.participants, 'f4'), 'prone')).toBe(false);

        await expect(
            cast('orcs-untamed-cyclops', 'unit-ground-slam', [
                'f1',
                'f2',
                'f3',
                'f4',
            ]).out
        ).rejects.toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });

    it.each([
        ['orcs-paokai', 'unit-lightning-breath', 2],
        ['orcs-untamed-cyclops', 'unit-ground-slam', 2],
    ])('%s / %s has a %i-round cooldown', async (key, abilityId, cd) => {
        const { out } = cast(key, abilityId, ['f1']);

        const o = get((await out).participants, 'o');

        const ability = o.battleData.resolvedAbilities.find(
            (a) => a.id === abilityId
        );

        if (!ability) throw new Error(abilityId);

        expect(withinLimits(o, ability, 1 + cd)).toBe(false);
        expect(withinLimits(o, ability, 2 + cd)).toBe(true);
    });
});

describe('Blood Frenzy (untamed cyclops)', () => {
    it('answers a melee hit with 100% of its attack on the attacker, once per round', () => {
        const ps = [orc('orcs-untamed-cyclops', 'c'), foe()];

        const first = run(ps, hit('foe', 'c', 'melee'));

        const dmg = avgOf(ps, 'c');

        expect(dmg).toBeGreaterThan(0);
        expect(hpOf(first.participants, 'foe')).toBe(200 - dmg);

        const second = run(first.participants, hit('foe', 'c', 'melee'));

        expect(hpOf(second.participants, 'foe')).toBe(200 - dmg);

        const next = run(
            run(second.participants, { type: 'roundStart' }, { round: 2 })
                .participants,
            hit('foe', 'c', 'melee'),
            { round: 2 }
        );

        expect(hpOf(next.participants, 'foe')).toBe(200 - 2 * dmg);
    });

    it('ignores ranged hits', () => {
        const ps = [orc('orcs-untamed-cyclops', 'c'), foe()];

        expect(
            hpOf(run(ps, hit('foe', 'c', 'ranged')).participants, 'foe')
        ).toBe(200);
    });
});

describe('Bloody Eye (bloodeyed cyclops)', () => {
    it('a failed DC 17 Wisdom save: 80% of the attack in psychic damage and berserk for 2 rounds', () => {
        const ps = [orc('orcs-bloodeyed-cyclops', 'c'), foe()];

        const out = act(ps, 'c', 'unit-bloody-eye', ['foe'], { rng: seq(0) });

        const dmg = Math.floor((avgOf(ps, 'c') * 80) / 100);

        expect(dmg).toBeGreaterThan(0);
        expect(hpOf(out.participants, 'foe')).toBe(200 - dmg);

        const effect = get(
            out.participants,
            'foe'
        ).battleData.activeEffects.find((e) =>
            e.effects.some((m) => m.type === 'berserk')
        );

        expect(effect?.duration).toBe(2);
    });

    it('can be aimed at an enemy from the action bar, not at an ally', async () => {
        const ps = [
            orc('orcs-bloodeyed-cyclops', 'c'),
            orc('orcs-warrior', 'w'),
            foe(),
        ];

        const cast = (targetId: string) =>
            abilityActionMutation(context({ participants: ps, rng: seq(0) }), {
                participantId: 'c',
                abilityKey: keyOf('c', 'unit-bloody-eye'),
                targetParticipantIds: [targetId],
            });

        expect(hpOf((await cast('foe')).participants, 'foe')).toBeLessThan(200);
        await expect(cast('w')).rejects.toThrow(
            expect.objectContaining({ code: 'invalid_target' })
        );
    });

    it('a passed save does nothing (the book halves the damage; the data does not)', () => {
        const ps = [orc('orcs-bloodeyed-cyclops', 'c'), foe()];

        const out = act(ps, 'c', 'unit-bloody-eye', ['foe'], {
            rng: seq(0.99),
        });

        expect(hpOf(out.participants, 'foe')).toBe(200);
        expect(hasMarker(get(out.participants, 'foe'), 'berserk')).toBe(false);
    });
});

describe('Spell Spoiling (goblin witch doctor)', () => {
    it('takes 30% less damage from spells, not from weapons', () => {
        const ps = [orc('orcs-goblin-witch-doctor', 'd'), foe()];

        const target = get(ps, 'd');

        expect(
            applyResistance(target, 100, 'fire', {
                rules: DEFAULT_RULES,
                participants: ps,
                fromSpell: true,
            }).finalDamage
        ).toBe(70);
        expect(
            applyResistance(target, 100, 'fire', {
                rules: DEFAULT_RULES,
                participants: ps,
            }).finalDamage
        ).toBe(100);
    });
});

describe('Maneuvering (centaurs) and Ambush (trapper)', () => {
    it('centaurs may Disengage as a bonus action but not Hide', () => {
        for (const key of [
            'orcs-centaur',
            'orcs-centaur-nomad',
            'orcs-centaur-marauder',
        ]) {
            const ps = [orc(key, 'c'), foe()];

            expect(coreActionCost('disengage', get(ps, 'c'), ps)).toBe(
                'bonusAction'
            );
            expect(coreActionCost('hide', get(ps, 'c'), ps)).toBe('action');
            expect(coreActionCost('dash', get(ps, 'c'), ps)).toBe('action');
        }
    });

    it('the trapper may Hide as a bonus action but not Disengage', () => {
        const ps = [orc('orcs-goblin-trapper', 't'), foe()];

        expect(coreActionCost('hide', get(ps, 't'), ps)).toBe('bonusAction');
        expect(coreActionCost('disengage', get(ps, 't'), ps)).toBe('action');
    });
});

describe('Devour (cyclopes)', () => {
    const CYCLOPES: Array<[string, number]> = [
        ['orcs-cyclops', 20],
        ['orcs-untamed-cyclops', 25],
        ['orcs-bloodeyed-cyclops', 25],
    ];

    const fallen = (id: string) => {
        const g = orc('orcs-goblin', id);

        return {
            ...g,
            combatStats: {
                ...g.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };
    };

    const eat = (key: string, targetId: string, ps?: BattleParticipant[]) =>
        abilityActionMutation(
            context({
                participants: ps ?? [
                    orc(key, 'c', { hp: 10 }),
                    fallen('g'),
                    orc('orcs-goblin', 'alive'),
                    foe(),
                ],
                rng: seq(0),
            }),
            {
                participantId: 'c',
                abilityKey: keyOf('c', 'unit-devour'),
                targetParticipantIds: [targetId],
            }
        );

    it.each(CYCLOPES)(
        '%s: eating a fallen creature restores %i% of max HP',
        async (key, pct) => {
            const done = await eat(key, 'g');

            expect(hpOf(done.participants, 'c')).toBe(
                10 + Math.floor((unitOf(key).hp * pct) / 100)
            );
        }
    );

    it('the target picker offers fallen creatures only', () => {
        const ps = [
            orc('orcs-cyclops', 'c'),
            fallen('g'),
            orc('orcs-goblin', 'alive'),
            foe(),
        ];

        const ability = get(ps, 'c').battleData.resolvedAbilities.find(
            (a) => a.id === 'unit-devour'
        );

        if (!ability) throw new Error('unit-devour');

        expect(
            bonusTargetCandidates(
                ability,
                ps.filter((p) => p.basicInfo.side === ParticipantSide.ALLY),
                ps.filter((p) => p.basicInfo.side === ParticipantSide.ENEMY),
                get(ps, 'c')
            ).map((p) => p.basicInfo.id)
        ).toEqual(['g']);
    });

    it('only a fallen creature can be eaten, and only once per battle', async () => {
        await expect(eat('orcs-cyclops', 'alive')).rejects.toThrow(
            expect.objectContaining({ code: 'invalid_target' })
        );

        const first = await eat('orcs-cyclops', 'g');

        const fresh = first.participants.map((p) => ({
            ...p,
            actionFlags: { ...p.actionFlags, hasUsedAction: false },
        }));

        await expect(eat('orcs-cyclops', 'g', fresh)).rejects.toThrow(
            expect.objectContaining({ code: 'ability_limit' })
        );
    });
});

describe('DM notes carry no engine effect', () => {
    const NOTES = [
        'unit-cowardice',
        'unit-defector',
        'unit-marksman',
        'unit-acute-hearing',
        'unit-siege-monster',
    ];

    it('are passive notes that say the DM applies them', () => {
        const seen = new Set<string>();

        for (const u of ORC_UNITS)
            for (const a of u.abilities)
                if (NOTES.includes(a.id)) {
                    seen.add(a.id);
                    expect(a.trigger).toEqual({ event: 'passive' });
                    expect(a.effects.map((e) => e.kind)).toEqual(['note']);
                    expect(a.description).toContain('Без ігрового ефекту');
                }

        expect([...seen].sort()).toEqual([...NOTES].sort());
    });
});
