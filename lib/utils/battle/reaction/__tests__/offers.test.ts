import { describe, expect, it } from 'vitest';

import { reactionOffers, type ReactionOffersArgs } from '../offers';
import type { ReactionTriggerInfo } from '../types';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { mazeMap } from '@/lib/utils/battle/modes/maze/__tests__/fixtures';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { Ruleset } from '@/lib/utils/rules';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const D20 = { ...DEFAULT_RULES, system: { key: 'd20' } } as Ruleset;

const map: BattleMapConfig = mazeMap({ exit: { x: 29, y: 9 } }, 30);

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const mk = (
    id: string,
    side: ParticipantSide,
    x: number,
    over: Partial<BattleParticipant> = {}
) => at({ ...makeParticipant({ id, side }), ...over }, x);

const caster = (
    id: string,
    x: number,
    spellSlots: Record<string, { max: number; current: number }>,
    grants?: SpellGrant[],
    known = ['shield']
) =>
    mk(id, ParticipantSide.ALLY, x, {
        spellcasting: { spellSlots, knownSpells: known, grants },
    });

const spellOf = (
    id: string,
    over: {
        casting?: object;
        targeting?: object;
        level?: number;
        cost?: string;
    } = {}
): CastableSpell =>
    ({
        id,
        name: id,
        level: over.level ?? 1,
        groupId: null,
        definition: {
            cost: over.cost ?? 'reaction',
            targeting: over.targeting ?? { kind: 'self' },
            casting: over.casting ?? { reactionOn: { on: 'hitAgainst' } },
        },
    }) as unknown as CastableSpell;

const abilityOf = (
    id: string,
    trigger: object,
    limits?: object
): ResolvedAbility =>
    resolved({
        id,
        name: id,
        trigger,
        effects: [],
        ...(limits && { limits }),
    } as never);

const enemy = mk('foe', ParticipantSide.ENEMY, 0);

const hit = (over: Partial<ReactionTriggerInfo> = {}): ReactionTriggerInfo => ({
    on: 'hitAgainst',
    attackerId: 'foe',
    targetId: 'wiz',
    attackKind: AttackType.MELEE,
    ...over,
});

const run = (
    participants: BattleParticipant[],
    over: Partial<ReactionOffersArgs> = {}
) =>
    reactionOffers({
        info: hit(),
        participants,
        spells: new Map([['shield', spellOf('shield')]]),
        rules: D20,
        map,
        round: 1,
        dmUserIds: null,
        ...over,
    });

const ids = (offers: ReturnType<typeof run>) =>
    offers.map((o) => o.options.map((x) => x.id));

describe('reactionOffers: spells', () => {
    it('offers Shield to the attacked caster with a slot', () => {
        const wiz = caster('wiz', 1, { '1': { max: 2, current: 2 } });

        const offers = run([enemy, wiz]);

        expect(ids(offers)).toEqual([['spell:shield']]);
        expect(offers[0].options[0].slotLevels).toEqual([1]);
        expect(offers[0].reactorId).toBe('wiz');
    });

    it('no slot, no offer', () => {
        const wiz = caster('wiz', 1, { '1': { max: 2, current: 0 } });

        expect(run([enemy, wiz])).toEqual([]);
    });

    it('a spent grant pool gives no offer, a free grant gives grantKey', () => {
        const spent = caster('wiz', 1, {}, [
            { spellId: 'shield', pool: 'unit-pool', key: 'g1' },
        ]);

        expect(run([enemy, spent])).toEqual([]);

        const free = caster('wiz', 1, {}, [{ spellId: 'shield', key: 'g1' }]);

        const [offer] = run([enemy, free]);

        expect(offer.options[0]).toMatchObject({
            grantKey: 'g1',
            slotLevels: [],
        });
    });

    it('a spent grant falls through to a slot offer', () => {
        const wiz = caster(
            'wiz',
            1,
            { '1': { max: 2, current: 2 } },
            [{ spellId: 'shield', pool: 'unit-pool', key: 'g1' }]
        );

        const [offer] = run([enemy, wiz]);

        expect(offer.options[0]).toMatchObject({
            id: 'spell:shield',
            slotLevels: [1],
        });
        expect(offer.options[0].grantKey).toBeUndefined();
    });

    it('a known cantrip needs no slot', () => {
        const wiz = caster('wiz', 1, {});

        const offers = run([enemy, wiz], {
            spells: new Map([['shield', spellOf('shield', { level: 0 })]]),
        });

        expect(offers[0].options[0].slotLevels).toEqual([]);
    });

    it('ignores non-reaction spells', () => {
        const wiz = caster('wiz', 1, { '1': { max: 1, current: 1 } });

        const spells = new Map([
            ['shield', spellOf('shield', { cost: 'action' })],
        ]);

        expect(run([enemy, wiz], { spells })).toEqual([]);
    });

    it('Hellish Rebuke reaches the attacker within its range', () => {
        const rebuke = spellOf('shield', {
            targeting: { kind: 'enemy', range: 60 },
            casting: { reactionOn: { on: 'damageTaken' } },
        });

        const info = {
            on: 'damageTaken',
            attackerId: 'foe',
            targetId: 'wiz',
            damage: 5,
        } as const;

        const spells = new Map([['shield', rebuke]]);

        const wiz = caster('wiz', 1, { '1': { max: 1, current: 1 } });

        const near = mk('foe', ParticipantSide.ENEMY, 12);

        expect(ids(run([near, wiz], { info, spells }))).toEqual([
            ['spell:shield'],
        ]);

        const far = mk('foe', ParticipantSide.ENEMY, 14);

        expect(run([far, wiz], { info, spells })).toEqual([]);
    });
});

describe('reactionOffers: gating', () => {
    const wiz = () => caster('wiz', 1, { '1': { max: 2, current: 2 } });

    it('used reaction or incapacitated blocks the offer', () => {
        const used = wiz();

        used.actionFlags = { ...used.actionFlags, hasUsedReaction: true };

        expect(run([enemy, used])).toEqual([]);

        const down = wiz();

        down.combatStats = {
            ...down.combatStats,
            status: 'unconscious',
        } as never;

        expect(run([enemy, down])).toEqual([]);
    });

    it('a wall between the reactor and the attacker blocks the offer', () => {
        const walled = mazeMap({ exit: { x: 29, y: 9 }, walls: ['0:5:e'] }, 30);

        expect(run([enemy, wiz()], { map: walled })).toEqual([]);
    });

    it('rules without rejudgeHit offer nothing on a hit', () => {
        expect(
            run([enemy, wiz()], {
                rules: parseRules({ system: { key: 'wfrp' } }) as Ruleset,
            })
        ).toEqual([]);
    });

    it('keeps initiative (participants) order', () => {
        const a = caster('wiz', 1, { '1': { max: 1, current: 1 } });

        const b = {
            ...caster('wiz2', 2, { '1': { max: 1, current: 1 } }),
        };

        const spells = new Map([
            [
                'shield',
                spellOf('shield', {
                    casting: {
                        reactionOn: { on: 'hitAgainst', whose: 'ally' },
                    },
                    targeting: { kind: 'ally', range: 60 },
                }),
            ],
        ]);

        const order = (ps: BattleParticipant[]) =>
            run(ps, { spells }).map((o) => o.reactorId);

        expect(order([enemy, a, b])).toEqual(['wiz2']);

        const info = hit({ targetId: 'wiz2' });

        expect(
            run([enemy, b, a], { spells, info }).map((o) => o.reactorId)
        ).toEqual(['wiz']);

        const both = hit({ targetId: 'tank' });

        const tank = mk('tank', ParticipantSide.ALLY, 3);

        expect(
            run([enemy, b, a, tank], { spells, info: both }).map(
                (o) => o.reactorId
            )
        ).toEqual(['wiz2', 'wiz']);
    });

    it('dm flag follows control', () => {
        const unit = mk('wiz', ParticipantSide.ALLY, 1, {
            spellcasting: {
                spellSlots: { '1': { max: 1, current: 1 } },
                knownSpells: ['shield'],
            },
        });

        const controlled = {
            ...unit,
            basicInfo: { ...unit.basicInfo, controlledBy: 'dm-user' },
        } as BattleParticipant;

        const [offer] = run([enemy, controlled], { dmUserIds: 'dm-user' });

        expect(offer.dm).toBe(true);
        expect(run([enemy, controlled])[0].dm).toBe(false);
    });
});

describe('reactionOffers: abilities', () => {
    const withAbility = (
        a: ResolvedAbility,
        id = 'knight',
        x = 1
    ): BattleParticipant =>
        mk(id, ParticipantSide.ALLY, x, {
            battleData: {
                ...makeParticipant({ id }).battleData,
                resolvedAbilities: [a],
                position: { x, y: 5 },
            },
        });

    it('Parry (melee) fires on melee but not ranged', () => {
        const parry = abilityOf('parry', {
            event: 'reaction',
            on: 'hitAgainst',
            attackKind: 'melee',
        });

        const k = withAbility(parry);

        const info = hit({ targetId: 'knight' });

        expect(run([enemy, k], { info })[0].options[0]).toMatchObject({
            kind: 'ability',
            label: 'parry',
        });
        expect(
            run([enemy, k], {
                info: { ...info, attackKind: AttackType.RANGED },
            })
        ).toEqual([]);
    });

    it('Protection (ally, 5 ft) covers adjacent allies only', () => {
        const prot = abilityOf('prot', {
            event: 'reaction',
            on: 'hitAgainst',
            whose: 'ally',
            rangeFt: 5,
        });

        const victim = mk('vic', ParticipantSide.ALLY, 5);

        const info = hit({ targetId: 'vic' });

        const near = withAbility(prot, 'k', 6);

        const far = withAbility(prot, 'k', 7);

        expect(ids(run([enemy, victim, near], { info }))).toEqual([
            ['ability:' + prot.key],
        ]);
        expect(run([enemy, victim, far], { info })).toEqual([]);
        expect(run([enemy, withAbility(prot, 'vic', 5)], { info })).toEqual([]);

        const foe2 = mk('foe2', ParticipantSide.ENEMY, 6);

        expect(run([enemy, victim, foe2], { info })).toEqual([]);
    });

    it('an exhausted limit blocks the offer', () => {
        const a = abilityOf(
            'limited',
            { event: 'reaction', on: 'hitAgainst' },
            { perRound: 1 }
        );

        const k = withAbility(a);

        const used = {
            ...k,
            battleData: {
                ...k.battleData,
                abilityUsage: {
                    [a.key]: { battle: 1, round: 1, turn: 1, lastRound: 1 },
                },
            },
        };

        const info = hit({ targetId: 'knight' });

        expect(run([enemy, k], { info })).toHaveLength(1);
        expect(run([enemy, used], { info })).toEqual([]);
    });

    it('damageTaken ignores whose ally', () => {
        const a = abilityOf('ward', {
            event: 'reaction',
            on: 'damageTaken',
            whose: 'ally',
        });

        const victim = mk('vic', ParticipantSide.ALLY, 5);

        expect(
            run([enemy, victim, withAbility(a, 'k', 6)], {
                info: {
                    on: 'damageTaken',
                    attackerId: 'foe',
                    targetId: 'vic',
                    damage: 3,
                },
            })
        ).toEqual([]);
    });
});
