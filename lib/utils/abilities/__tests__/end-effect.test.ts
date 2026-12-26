import { describe, expect, it } from 'vitest';

import { makeEffect, makeParticipant, resolved, seq } from './fixtures';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { grantedAbilitiesOf } from '@/lib/utils/abilities/engine/core/participants';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { markKey } from '@/lib/utils/abilities/engine/effects/marks';
import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { matchingEffects } from '@/lib/utils/abilities/registry/effects/marks/effect-match';
import type { EffectMatch } from '@/lib/utils/abilities/schema';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { applyGrantAbilities } from '@/lib/utils/battle/spell/cast/grants/ability';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { applyCondition5e } from '@/systems/d20/rules/conditions/apply';
import type { AbilityEvent, ResolvedAbility } from '@/types/abilities';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const ctx = { round: 1, rng: seq(0), rules: DEFAULT_RULES };

const ward = (id: string, by: string): ActiveEffect =>
    makeEffect(id, {
        type: 'condition',
        effects: [{ type: 'no_reaction', value: 1 }],
        source: { participantId: by, name: by, abilityName: 'Sanctuary' },
    });

const endGrant = (match: EffectMatch) =>
    resolved({
        trigger: { event: 'attack', phase: 'after', role: 'attacker' },
        effects: [{ kind: 'endEffect', target: 'self', match }],
    });

function holder(
    ability: ResolvedAbility,
    extra: ActiveEffect[] = []
): BattleParticipant {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('carrier', {
                    source: {
                        participantId: 'c',
                        name: 'c',
                        abilityName: 'Sanctuary',
                    },
                    granted: { abilities: [ability], casterId: 'c' },
                }),
                ward('same', 'c'),
                ward('other', 'x'),
                ...extra,
            ],
        },
    };
}

const attackBefore: AbilityEvent = {
    type: 'attack',
    phase: 'after',
    actorId: 'h',
    targetId: 't',
    attackKind: AttackType.MELEE,
};

const ids = (p: BattleParticipant) =>
    p.battleData.activeEffects.map((e) => e.id);

describe("endEffect match 'grant'", () => {
    it('removes the carrier and the same caster/spell state, not another caster', () => {
        const a = endGrant('grant');

        const r = runAbilities([holder(a)], attackBefore, ctx);

        expect(ids(r.participants[0])).toEqual(['other']);
    });

    it('does nothing outside a granted ability', () => {
        const a = endGrant('grant');

        const p = holder(a);

        const own = {
            ...p,
            battleData: {
                ...p.battleData,
                resolvedAbilities: [a],
                activeEffects: p.battleData.activeEffects.filter(
                    (e) => !e.granted
                ),
            },
        };

        const r = runAbilities([own], attackBefore, ctx);

        expect(ids(r.participants[0])).toEqual(['same', 'other']);
    });

    it('grantedBy is set on read, not persisted in the carrier', () => {
        const a = endGrant('grant');

        const p = holder(a);

        expect(grantedAbilitiesOf(p)[0].grantedBy).toEqual({
            casterId: 'c',
            effectId: 'carrier',
        });
        expect(
            p.battleData.activeEffects[0].granted?.abilities[0]
        ).not.toHaveProperty('grantedBy');
    });
});

describe('endEffect match by mark / condition', () => {
    const own = (match: EffectMatch, extra: ActiveEffect[]) => {
        const a = endGrant(match);

        const p = makeParticipant({ id: 'h', abilities: [a] });

        return {
            ...p,
            battleData: { ...p.battleData, activeEffects: extra },
        };
    };

    it('{markId} removes the mark only', () => {
        const p = own({ markId: 'prey' }, [
            makeEffect('m', { abilityKey: markKey('prey') }),
            makeEffect('k'),
        ]);

        expect(
            ids(runAbilities([p], attackBefore, ctx).participants[0])
        ).toEqual(['k']);
    });

    it('{condition} removes effects carrying the condition', () => {
        const p = own({ condition: 'no_reaction' }, [
            ward('w', 'x'),
            makeEffect('k'),
        ]);

        expect(
            ids(runAbilities([p], attackBefore, ctx).participants[0])
        ).toEqual(['k']);
    });
});

describe('matchingEffects', () => {
    it('grant without grantedBy is empty', () => {
        const a = endGrant('grant');

        expect(matchingEffects(holder(a), 'grant', a)).toEqual([]);
    });
});

describe('spell grant carrier and its states share the stamp', () => {
    it('applyCondition of the same cast carries the carrier abilityName', () => {
        const spellAbility = resolved(
            {
                id: 'sp',
                name: 'Sanctuary',
                trigger: { event: 'spellCast' },
                effects: [],
            } as never,
            { type: 'effect', id: 'sp1', name: 'Sanctuary' }
        );

        const granted = endGrant('grant');

        const caster = makeParticipant({ id: 'c' });

        const target = makeParticipant({ id: 'h' });

        const flow = {
            ps: [caster, target],
            messages: [],
            summons: [],
            ctx,
        };

        applyGrantAbilities({
            flow,
            effects: [
                {
                    kind: 'grantAbility',
                    ability: granted,
                    target: 'targets',
                    duration: { rounds: 3 },
                },
            ] as never,
            casterId: 'c',
            castId: 'cast',
            targetIds: ['h'],
            ability: spellAbility,
            saveDc: undefined,
            round: 1,
        });

        const r = applyEffect({
            participants: flow.ps,
            ability: spellAbility,
            effectIndex: 1,
            ownerId: 'c',
            effect: {
                kind: 'applyCondition',
                condition: 'no_reaction',
                duration: { rounds: 3 },
                target: 'eventTarget',
            },
            targetIds: ['h'],
            event: {
                type: 'spellCast',
                phase: 'after',
                actorId: 'c',
                targetIds: ['h'],
            } as AbilityEvent,
            ctx,
        });

        const h = r.participants.find((p) => p.basicInfo.id === 'h');

        if (!h) throw new Error('h');

        const [grantedAbility] = grantedAbilitiesOf(h);

        const names = h.battleData.activeEffects.map(
            (e) => e.source?.abilityName
        );

        expect(names).toEqual(['Sanctuary', 'Sanctuary']);
        expect(matchingEffects(h, 'grant', grantedAbility)).toHaveLength(2);
    });
});

describe('Sanctuary through a real attack', () => {
    it('the attack ends the ward and its carrier', () => {
        const a = endGrant('grant');

        const attacker = holder(a);

        const sword = {
            id: 'sw',
            name: 'Sword',
            type: AttackType.MELEE,
            attackBonus: 5,
            damageDice: '1d6',
            damageType: 'slashing',
        };

        const target = makeParticipant({
            id: 't',
            side: ParticipantSide.ENEMY,
            hp: 50,
            maxHp: 50,
        });

        const r = processAttack({
            rules: DEFAULT_RULES,
            attacker: {
                ...attacker,
                battleData: { ...attacker.battleData, attacks: [sword] },
            },
            target,
            attack: sword,
            d20Roll: 15,
            damageRolls: [4],
            allParticipants: [attacker, target],
            currentRound: 1,
            battleId: 'b1',
            rng: seq(0),
        });

        expect(ids(r.attackerUpdated)).toEqual(['other']);
    });
});

describe('Invisibility ends after the roll', () => {
    it('the breaking attack keeps advantage and the condition is gone afterwards', () => {
        const base = makeParticipant({ id: 'h' });

        const target = makeParticipant({
            id: 't',
            side: ParticipantSide.ENEMY,
            hp: 50,
            maxHp: 50,
        });

        const sword = {
            id: 'sw',
            name: 'Sword',
            type: AttackType.MELEE,
            attackBonus: 5,
            damageDice: '1d6',
            damageType: 'slashing',
        };

        const inv = applyCondition5e([base, target], 'h', {
            key: 'invisible',
            rounds: 5,
            source: {
                participantId: 'c',
                name: 'Invisibility',
                abilityName: 'Invisibility',
            },
            sourceName: 'Invisibility',
            timedKey: 'invisible',
            round: 1,
            rules: DEFAULT_RULES,
        }).participants[0];

        const carrier = makeEffect('carrier', {
            source: {
                participantId: 'c',
                name: 'c',
                abilityName: 'Invisibility',
            },
            granted: { abilities: [endGrant('grant')], casterId: 'c' },
        });

        const attacker = {
            ...inv,
            battleData: {
                ...inv.battleData,
                attacks: [sword],
                activeEffects: [...inv.battleData.activeEffects, carrier],
            },
        };

        expect(
            attacker.battleData.activeEffects.filter(
                (e) => e.source?.abilityName === 'Invisibility'
            ).length
        ).toBeGreaterThan(1);

        const r = processAttack({
            rules: DEFAULT_RULES,
            attacker,
            target,
            attack: sword,
            d20Roll: 15,
            damageRolls: [4],
            allParticipants: [attacker, target],
            currentRound: 1,
            battleId: 'b1',
            rng: seq(0),
        });

        expect(JSON.stringify(r.battleAction)).toContain('advantage');
        expect(
            r.attackerUpdated.battleData.activeEffects.some(
                (e) => e.source?.abilityName === 'Invisibility'
            )
        ).toBe(false);
    });
});
