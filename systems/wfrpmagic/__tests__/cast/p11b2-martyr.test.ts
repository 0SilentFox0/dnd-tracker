import { describe, expect, it } from 'vitest';

import spells from '@/data/templates/grim-d100/spells.json';
import {
    AttackType,
    ParticipantSide,
} from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { applyFlowDamage } from '@/lib/utils/battle/common/action-flow';
import { RulesetSchema } from '@/lib/utils/battle/kit';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { withEngagement } from '@/systems/wfrp/rules/combat/movement/engagement';
import { participantStats, wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState } from '@/systems/wfrp/rules/state';
import { caster as wfrpCaster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const RULES = RulesetSchema.parse({ ...WFRP_RULES, edition: { preset: 'canon5e' } });

const map = { cols: 40, rows: 10, background: null, opacity: 0.3 };

const PASS = () => 0.0;

type Row = Record<string, unknown> & { slug: string; targeting: unknown };

const row = (slug: string) =>
    (spells as unknown as Row[]).find((s) => s.slug === slug) as Row;

const castable = (slug: string): CastableSpell => {
    const r = row(slug);

    return {
        id: slug,
        name: slug,
        level: 1,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: r.targeting,
            resolution: r.resolution ?? { kind: 'auto' },
            effects: r.spellEffects,
            raceModifiers: [],
            casting: r.casting,
        } as unknown as SpellDefinition,
    };
};

const sword: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '1d6',
    damageType: 'slashing',
};

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const mage = (over: Parameters<typeof wfrpCaster>[0] = {}): BattleParticipant =>
    at(
        wfrpCaster({
            base: { int: 70, wp: 60, fel: 40, t: 40 },
            ap: { head: 1, arm: 1, body: 1, leg: 1 },
            ...over,
        }),
        0
    );

const fighter = (
    id: string,
    side: ParticipantSide,
    { s = 30, t = 30, hp = 30 } = {}
): BattleParticipant => {
    const p = makeParticipant({ id, side, hp, maxHp: 30 });

    const characteristics = {
        ...DEFAULT_CHARACTERISTICS,
        base: { ...DEFAULT_CHARACTERISTICS.base, ws: 40, ag: 40, s, t },
    };

    return {
        ...p,
        abilities: { ...p.abilities, ...wfrpAbilitiesOf(characteristics) },
        battleData: { ...p.battleData, attacks: [sword] },
    };
};

const get = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

const warded = () => {
    const c = mage();

    const ward = fighter('w', ParticipantSide.ALLY, { t: 30 });

    const r = castSpell({
        rules: RULES,
        caster: c,
        spell: castable('shouldered-pain'),
        targetIds: ['w'],
        allParticipants: [c, at(ward, 1)],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: PASS,
        map,
        castTest: { roll: 5 },
    });

    return r.allParticipantsUpdated;
};

const bolt = (): CastableSpell => ({
    ...castable('shouldered-pain'),
    id: 'bolt',
    definition: {
        ...castable('shouldered-pain').definition,
        targeting: { kind: 'enemy', range: 30 },
        effects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'magic',
            },
        ],
        damageBonus: 8,
        casting: { magic: { cn: 3, kind: 'arcane', overcast: null } },
    } as unknown as SpellDefinition,
});

describe('shouldered-pain (Martyr)', () => {
    it('grants Martyr to the ally for Fellowship Bonus rounds', () => {
        const ps = warded();

        expect(
            get(ps, 'w').battleData.activeEffects.some((e) =>
                e.granted?.abilities.some((a) =>
                    a.effects.some((x) => (x.kind as string) === 'wfrpMartyr')
                )
            )
        ).toBe(true);
        expect(get(ps, 'w').battleData.activeEffects.find((e) => e.granted)?.granted?.casterId).toBe('c');
    });

    it('a blow on the bearer is suffered by the caster after TB + FB + AP; the bearer is untouched', () => {
        const ps = warded();

        const foe = fighter('a', ParticipantSide.ENEMY, { s: 40 });

        const caster = get(ps, 'c');

        const r = processAttack({
            attacker: foe,
            target: get(ps, 'w'),
            attack: sword,
            d20Roll: 30,
            damageRolls: [20],
            allParticipants: [...ps, foe],
            currentRound: 1,
            battleId: 'b',
            rng: seq(0.3),
            rules: RULES,
        });

        const bearer = get((r.allParticipantsUpdated ?? []), 'w');

        const after = get((r.allParticipantsUpdated ?? []), 'c');

        expect(bearer.combatStats.currentHp).toBe(30);
        expect(after.combatStats.currentHp).toBeLessThan(
            caster.combatStats.currentHp
        );
    });

    it('soak uses the caster TB + FB + AP, not the bearer', () => {
        const run = (fel: number) => {
            const ps = warded().map((p) =>
                p.basicInfo.id === 'c'
                    ? mage({ base: { int: 70, wp: 60, fel, t: 40 } })
                    : p
            );

            const foe = fighter('a', ParticipantSide.ENEMY, { s: 40 });

            const r = processAttack({
                attacker: foe,
                target: get(ps, 'w'),
                attack: sword,
                d20Roll: 30,
                damageRolls: [20],
                allParticipants: [...ps, foe],
                currentRound: 1,
                battleId: 'b',
                rng: seq(0.3),
                rules: RULES,
            });

            return (
                get(ps, 'c').combatStats.currentHp -
                get((r.allParticipantsUpdated ?? []), 'c').combatStats.currentHp
            );
        };

        expect(run(70)).toBeLessThan(run(20));
    });

    it('a critical on a fully soaked blow lands on the caster, not on the bearer', () => {
        const ps = warded().map((p) =>
            p.basicInfo.id === 'c'
                ? mage({ base: { int: 70, wp: 60, fel: 40, t: 90 } })
                : p
        );

        const foe = fighter('a', ParticipantSide.ENEMY, { s: 30 });

        const r = processAttack({
            attacker: foe,
            target: get(ps, 'w'),
            attack: sword,
            d20Roll: 11,
            damageRolls: [1],
            allParticipants: [...ps, foe],
            currentRound: 1,
            battleId: 'b',
            rng: seq(0.3),
            rules: RULES,
        });

        const out = (r.allParticipantsUpdated ?? []);

        const critsOf = (p: BattleParticipant) => wfrpState(p).critWounds ?? 0;

        expect(get(out, 'w').combatStats.currentHp).toBe(
            get(ps, 'w').combatStats.currentHp
        );
        expect(critsOf(get(out, 'c'))).toBeGreaterThan(critsOf(get(ps, 'c')));
        expect(critsOf(get(out, 'w'))).toBe(critsOf(get(ps, 'w')));
        expect(get(out, 'w').battleData.activeEffects).toEqual(
            get(ps, 'w').battleData.activeEffects
        );
    });

    it('spell damage is redirected the same way', () => {
        const ps = warded();

        const foe = at(fighter('a', ParticipantSide.ENEMY), 3);

        const bearer = get(ps, 'w');

        const r = castSpell({
            rules: RULES,
            caster: foe,
            spell: bolt(),
            targetIds: ['w'],
            allParticipants: [...ps, foe],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: PASS,
            map,
            castTest: { roll: 5 },
        });

        const out = r.allParticipantsUpdated;

        expect(get(out, 'w').combatStats.currentHp).toBe(
            bearer.combatStats.currentHp
        );

        const lost =
            get(ps, 'c').combatStats.currentHp -
            get(out, 'c').combatStats.currentHp;

        expect(lost).toBeGreaterThan(0);
        expect(r.battleAction.actionDetails.totalDamage).toBe(lost);
    });
});

describe('acid-veins (Corrosive Blood)', () => {
    const cast = (optionIndex: number) =>
        castSpell({
            rules: RULES,
            caster: mage(),
            spell: castable('acid-veins'),
            targetIds: ['c'],
            allParticipants: [mage()],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: PASS,
            map,
            castTest: { roll: 5 },
            optionIndex,
        }).allParticipantsUpdated;

    const flowHit = (ps: BattleParticipant[], amount: number) => {
        const before = get(ps, 'c');

        const after = {
            ...before,
            combatStats: {
                ...before.combatStats,
                currentHp: before.combatStats.currentHp - amount,
            },
        };

        const flow = {
            ps: ps.map((p) => (p.basicInfo.id === 'c' ? after : p)),
            messages: [] as unknown[],
            summons: [] as unknown[],
            ctx: { rules: RULES, rng: seq(0.35), round: 1, map },
        };

        applyFlowDamage(flow as never, before, amount);

        return flow.ps;
    };

    const near = (id: string, x: number) =>
        at(fighter(id, ParticipantSide.ENEMY), x);

    it('grants the Corrosive Blood trait as option 0', () => {
        const effects = get(cast(0), 'c').battleData.activeEffects;

        expect(
            effects.some((e) =>
                e.granted?.abilities.some((a) =>
                    a.effects.some(
                        (x) =>
                            (x.kind as string) === 'wfrpCreature' &&
                            (x as unknown as { trait: string }).trait === 'corrosiveBlood'
                    )
                )
            )
        ).toBe(true);
    });

    it('wounded bearer: one 1d10 to everyone Engaged', () => {
        const ps = [...cast(0), near('e1', 1), near('e2', 1)].map((p) =>
            p.basicInfo.id === 'c' ? withEngagement(withEngagement(p, 'e1'), 'e2') : p
        );

        const out = flowHit(ps, 3);

        const lost = (id: string) =>
            get(ps, id).combatStats.currentHp - get(out, id).combatStats.currentHp;

        const tb = participantStats(get(ps, 'e1'))?.tb ?? 0;

        // seq(0.35) rolls a 4 on the d10, then the victim's Toughness Bonus soaks
        expect(tb).toBeGreaterThan(0);
        expect(lost('e1')).toBe(Math.max(0, 4 - tb));
        expect(lost('e1')).toBe(lost('e2'));
    });

    it('not wounded: nothing happens', () => {
        const ps = [...cast(0), near('e1', 1)].map((p) =>
            p.basicInfo.id === 'c' ? withEngagement(p, 'e1') : p
        );

        const out = flowHit(ps, 0);

        expect(get(out, 'e1').combatStats.currentHp).toBe(
            get(ps, 'e1').combatStats.currentHp
        );
    });

    it('the body option grants no trait', () => {
        const effects = get(cast(1), 'c').battleData.activeEffects;

        expect(
            effects.some((e) =>
                e.granted?.abilities.some((a) =>
                    a.effects.some((x) => (x.kind as string) === 'wfrpCreature')
                )
            )
        ).toBe(false);
    });
});
