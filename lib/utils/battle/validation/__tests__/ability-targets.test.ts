import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { assertAbilityTargets } from '@/lib/utils/battle/validation/ability-targets';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

const ability = (targetSide: 'allyOrSelf' | 'ally'): ResolvedAbility =>
    ({
        key: 'k',
        name: 'Sacrifice',
        trigger: { event: 'bonusAction' },
        targetSide,
        effects: [
            {
                kind: 'dealDamage',
                amount: { percentOf: 'maxHp', value: 10 },
                target: 'eventTarget',
            },
        ],
        source: { type: 'skill', id: 's', name: 'S' },
    }) as ResolvedAbility;

const owner = createMockParticipant();

const withId = (
    id: string,
    over: Partial<BattleParticipant> = {}
): BattleParticipant =>
    createMockParticipant({
        basicInfo: { ...owner.basicInfo, id },
        ...over,
    });

const mate = withId('mate');

const foe = createMockParticipant({
    basicInfo: { ...owner.basicInfo, id: 'foe', side: ParticipantSide.ENEMY },
});

const dead = withId('dead', {
    combatStats: { ...owner.combatStats, currentHp: 0, status: 'dead' },
} as Partial<BattleParticipant>);

const all = [owner, mate, foe, dead];

const check = (a: ResolvedAbility, id: string) =>
    assertAbilityTargets(a, all, [id], { owner, rules: DEFAULT_RULES });

describe('assertAbilityTargets with targetSide allyOrSelf', () => {
    const a = ability('allyOrSelf');

    it('accepts the owner and an ally', () => {
        expect(check(a, owner.basicInfo.id)).toEqual([owner.basicInfo.id]);
        expect(check(a, 'mate')).toEqual(['mate']);
    });

    it('rejects an enemy', () => {
        expect(() => check(a, 'foe')).toThrow(
            expect.objectContaining({ code: 'invalid_target' })
        );
    });

    it('rejects an inactive ally', () => {
        expect(() => check(a, 'dead')).toThrow(
            expect.objectContaining({ code: 'invalid_target' })
        );
    });

    it('plain ally still rejects the owner', () => {
        expect(() => check(ability('ally'), owner.basicInfo.id)).toThrow(
            expect.objectContaining({ code: 'invalid_target' })
        );
    });
});

describe('assertAbilityTargets with a bloodless-target condition', () => {
    const bloodless = {
        ...ability('allyOrSelf'),
        condition: {
            type: 'not',
            condition: {
                type: 'targetCreatureType',
                types: ['undead', 'construct', 'elemental'],
                who: 'eventTarget',
            },
        },
    } as ResolvedAbility;

    const typed = (id: string, creatureType?: string) =>
        withId(id, {
            abilities: { ...owner.abilities, creatureType },
        } as Partial<BattleParticipant>);

    const ps = [
        owner,
        typed('skeleton', 'undead'),
        typed('golem', 'construct'),
        typed('spirit', 'Elemental'),
        typed('knight', 'humanoid'),
        typed('untyped'),
    ];

    const run = (id: string, who: BattleParticipant = owner) =>
        assertAbilityTargets(bloodless, ps, [id], {
            owner: who,
            rules: DEFAULT_RULES,
        });

    it.each(['skeleton', 'golem', 'spirit'])('rejects %s as payer', (id) => {
        expect(() => run(id)).toThrow(
            expect.objectContaining({ code: 'invalid_target' })
        );
    });

    it.each(['knight', 'untyped'])('accepts %s as payer', (id) => {
        expect(run(id)).toEqual([id]);
    });

    it('accepts the hero himself and rejects a bloodless hero paying himself', () => {
        expect(run(owner.basicInfo.id)).toEqual([owner.basicInfo.id]);

        const undeadHero = typed(owner.basicInfo.id, 'undead');

        expect(() =>
            assertAbilityTargets(
                bloodless,
                [undeadHero],
                [owner.basicInfo.id],
                {
                    owner: undeadHero,
                    rules: DEFAULT_RULES,
                }
            )
        ).toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });

    it('does not reject a bloodless owner for an untargeted ability', () => {
        const undeadHero = typed(owner.basicInfo.id, 'undead');

        const untargeted = {
            ...bloodless,
            targetSide: undefined,
            effects: [
                {
                    kind: 'dealDamage',
                    amount: { percentOf: 'maxHp', value: 10 },
                    target: 'self',
                },
            ],
        } as ResolvedAbility;

        expect(
            assertAbilityTargets(untargeted, [undeadHero], [], {
                owner: undeadHero,
                rules: DEFAULT_RULES,
            })
        ).toEqual([]);
    });

    it('rejects a bloodless owner paying with no explicit target', () => {
        const undeadHero = typed(owner.basicInfo.id, 'undead');

        expect(() =>
            assertAbilityTargets(bloodless, [undeadHero], [], {
                owner: undeadHero,
                rules: DEFAULT_RULES,
            })
        ).toThrow(expect.objectContaining({ code: 'invalid_target' }));
    });
});
