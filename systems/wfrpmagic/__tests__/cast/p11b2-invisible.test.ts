import { describe, expect, it } from 'vitest';

import spells from '@/data/templates/grim-d100/spells.json';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { targetGate } from '@/lib/utils/battle/common/targetable';
import { RulesetSchema } from '@/lib/utils/battle/kit';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { caster as wfrpCaster } from '@/systems/wfrp/rules/magic/__tests__/fixtures';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const RULES = RulesetSchema.parse({ ...WFRP_RULES, edition: { preset: 'canon5e' } });

const map = { cols: 40, rows: 10, background: null, opacity: 0.3 };

const PASS = () => 0.0;

const FAIL = () => 0.99;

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
            resolution: { kind: 'auto' },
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

const mage = (channelledSl = 0): BattleParticipant =>
    at(
        wfrpCaster({
            base: { int: 70, wp: 60, fel: 40, t: 40 },
            ap: { head: 1, arm: 1, body: 1, leg: 1 },
            channelledSl,
        }),
        0
    );

const fighter = (id: string, side: ParticipantSide): BattleParticipant => {
    const p = makeParticipant({ id, side, hp: 30, maxHp: 30 });

    const characteristics = {
        ...DEFAULT_CHARACTERISTICS,
        base: { ...DEFAULT_CHARACTERISTICS.base, ws: 40, ag: 40, wp: 30 },
    };

    return {
        ...p,
        abilities: { ...p.abilities, ...wfrpAbilitiesOf(characteristics) },
        battleData: { ...p.battleData, attacks: [sword] },
    };
};

const get = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

const grantedKind = (p: BattleParticipant, kind: string) =>
    p.battleData.activeEffects.some((e) =>
        e.granted?.abilities.some((a) => a.effects.some((x) => x.kind === kind))
    );

const castOn = (
    slug: string,
    caster: BattleParticipant,
    targetIds: string[],
    all: BattleParticipant[]
) =>
    castSpell({
        rules: RULES,
        caster,
        spell: castable(slug),
        targetIds,
        allParticipants: all,
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: PASS,
        map,
        castTest: { roll: 5 },
    }).allParticipantsUpdated;

const gate = (
    ps: BattleParticipant[],
    actorId: string,
    targetId: string,
    rng = PASS,
    rules = RULES
) =>
    targetGate({
        participants: ps,
        actorId,
        targetIds: [targetId],
        rules,
        map,
        rng,
    });

const cloaked = () => {
    const c = mage(10);

    const ally = at(fighter('w', ParticipantSide.ALLY), 1);

    const foe = at(fighter('a', ParticipantSide.ENEMY), 2);

    return { ps: castOn('cloak-of-nothing', c, ['w'], [c, ally, foe]), c };
};

describe('cloak-of-nothing (INV-1)', () => {
    it('grants invisibility to the target', () => {
        expect(grantedKind(get(cloaked().ps, 'w'), 'wfrpInvisible')).toBe(true);
    });

    it('an enemy cannot choose the bearer', () => {
        const { ps } = cloaked();

        expect(() => gate(ps, 'a', 'w')).toThrow(/targetInvisible/);
    });

    it('an ally can choose the bearer', () => {
        const { ps } = cloaked();

        expect(gate(ps, 'c', 'w')).toBeUndefined();
    });

    it('the bearer attacking drops the invisibility', () => {
        const { ps } = cloaked();

        const r = processAttack({
            attacker: get(ps, 'w'),
            target: get(ps, 'a'),
            attack: sword,
            d20Roll: 30,
            damageRolls: [3],
            allParticipants: ps,
            currentRound: 1,
            battleId: 'b',
            rng: seq(0.3),
            rules: RULES,
        });

        expect(grantedKind(get((r.allParticipantsUpdated ?? []), 'w'), 'wfrpInvisible')).toBe(
            false
        );
    });

    it('the bearer casting drops the invisibility', () => {
        const { ps } = cloaked();

        const bearer = get(ps, 'w');

        const caster = { ...mage(), battleData: { ...mage().battleData, activeEffects: bearer.battleData.activeEffects } };

        expect(grantedKind(caster, 'wfrpInvisible')).toBe(true);

        const next = castOn('keen-hand-boon', caster, ['w'], [caster, bearer]);

        expect(grantedKind(get(next, 'c'), 'wfrpInvisible')).toBe(false);
    });

    it('stays untargetable-free in a d20 ruleset', () => {
        const { ps } = cloaked();

        expect(gate(ps, 'a', 'w', PASS, DEFAULT_RULES)).toBeUndefined();
    });
});

describe('shame-ward-boon (AG-1)', () => {
    const warded = () => {
        const c = mage();

        const ally = at(fighter('w', ParticipantSide.ALLY), 1);

        const foe = at(fighter('a', ParticipantSide.ENEMY), 2);

        return castOn('shame-ward-boon', c, ['w'], [c, ally, foe]);
    };

    it('grants the attack gate', () => {
        expect(grantedKind(get(warded(), 'w'), 'wfrpAttackGate')).toBe(true);
    });

    it('a failed Cool test blocks the enemy with a log line', () => {
        const blocked = gate(warded(), 'a', 'w', FAIL);

        expect(blocked).toBeDefined();
        expect(JSON.stringify(blocked)).toContain('attackGateFailed');
    });

    it('a passed Cool test lets the attack go', () => {
        expect(gate(warded(), 'a', 'w', PASS)).toBeUndefined();
    });

    it('an ally needs no test', () => {
        expect(gate(warded(), 'c', 'w', FAIL)).toBeUndefined();
    });
});
