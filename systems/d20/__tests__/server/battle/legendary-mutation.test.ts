import { describe, expect, it, vi } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    context,
    hero,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { courageIn, withCourage } from '@/lib/test/courage';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import { BattleAccessError } from '@/lib/utils/battle/store';
import { D20_ERRORS } from '@/systems/d20/constants/errors';
import { createLegendaryMutation } from '@/systems/d20/server/battle/legendary/mutation';
import type { BattleParticipant } from '@/types/battle';

const spell = vi.fn();

const legendaryMutation = createLegendaryMutation({ spell });

const wing = resolved({
    id: 'wing',
    name: 'Удар крилами',
    trigger: { event: 'action' },
    limits: { legendaryCost: 2 },
    effects: [{ kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 }],
});

const plain = resolved({
    id: 'bite',
    name: 'Укус',
    trigger: { event: 'action' },
    effects: [{ kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 }],
});

const dragonOf = (
    over: Partial<BattleParticipant['battleData']> = {},
    stats: Partial<BattleParticipant['combatStats']> = {}
): BattleParticipant => {
    const p = participant('dragon', {
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
        name: 'Дракон',
        sourceType: 'unit',
    });

    const dragon: BattleParticipant = {
        ...p,
        combatStats: { ...p.combatStats, ...stats },
        battleData: {
            ...p.battleData,
            attacks: [
                {
                    id: 'tail',
                    name: 'Хвіст',
                    type: AttackType.MELEE,
                    attackBonus: 30,
                    damageDice: '1d6',
                    damageType: 'bludgeoning',
                },
            ],
            resolvedAbilities: [wing, plain],
            legendary: { actions: 3, actionsLeft: 3, resistLeft: 0 },
            ...over,
        },
    };

    return withCourage(dragon, 0);
};

const dm = (dragon: BattleParticipant, turnIndex = 0) =>
    context({
        participants: [hero, dragon],
        isDM: true,
        userId: 'dm',
        rng: () => 0.5,
        scene: { ...context().scene, turnIndex },
    });

const find = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

const attack = {
    participantId: 'dragon',
    option: { kind: 'attack' as const, attackIndex: 0, targetId: 'hero' },
};

const ability = (abilityKey: string, targetIds?: string[]) => ({
    participantId: 'dragon',
    option: { kind: 'ability' as const, abilityKey, targetIds },
});

describe('legendary mutation', () => {
    it('атака поза ходом: −1 дія, подія легендарної дії й атаки; правила дій 5e не потрібні', async () => {
        const out = await legendaryMutation(dm(dragonOf()), attack);

        expect(
            find(out.participants, 'dragon').battleData.legendary?.actionsLeft
        ).toBe(2);
        expect(out.events).toHaveLength(2);
        expect(eventTextOf(out.events[0])).toBe(
            '👑 Дракон: легендарна дія — Хвіст (2/3)'
        );
        expect(
            find(out.participants, 'hero').combatStats.currentHp
        ).toBeLessThan(20);
    });

    it('вміння коштує legendaryCost і рахує використання', async () => {
        const out = await legendaryMutation(dm(dragonOf()), ability(wing.key));

        const d = find(out.participants, 'dragon');

        expect(d.battleData.legendary?.actionsLeft).toBe(1);
        expect(courageIn(d)).toBe(1);
        expect(d.battleData.abilityUsage?.[wing.key].battle).toBe(1);
    });

    it('звичайне вміння легендарною дією не використовується', async () => {
        await expect(
            legendaryMutation(dm(dragonOf()), ability(plain.key))
        ).rejects.toMatchObject({
            message: D20_ERRORS.LEGENDARY_UNKNOWN,
        });
    });

    it('свій хід, бюджет, мертвий, атака по союзнику — відмова без змін', async () => {
        await expect(
            legendaryMutation(dm(dragonOf(), 1), attack)
        ).rejects.toMatchObject({
            message: 'battleD20.legendary.reject.ownTurn',
        });
        await expect(
            legendaryMutation(
                dm(
                    dragonOf({
                        legendary: {
                            actions: 3,
                            actionsLeft: 1,
                            resistLeft: 0,
                        },
                    })
                ),
                ability(wing.key)
            )
        ).rejects.toMatchObject({
            message: 'battleD20.legendary.reject.short',
            params: { left: 1, cost: 2 },
        });
        await expect(
            legendaryMutation(
                dm(dragonOf({}, { currentHp: 0, status: 'dead' })),
                attack
            )
        ).rejects.toMatchObject({ message: 'battleActions.reject.cannotAct' });

        const ally = participant('imp', {
            side: ParticipantSide.ENEMY,
            controlledBy: 'dm',
        });

        const ctx = context({
            participants: [hero, dragonOf(), ally],
            isDM: true,
            userId: 'dm',
            rng: () => 0.5,
        });

        await expect(
            legendaryMutation(ctx, {
                ...attack,
                option: { ...attack.option, targetId: 'imp' },
            })
        ).rejects.toMatchObject({
            message: 'battleActions.reject.enemyRequired',
        });
    });

    it('гравець — 403', async () => {
        await expect(
            legendaryMutation(
                context({ participants: [hero, dragonOf()] }),
                attack
            )
        ).rejects.toBeInstanceOf(BattleAccessError);
    });
});

describe('linked legendary attacks', () => {
    const linked = resolved({
        id: 'pounce',
        name: 'Стрибок',
        trigger: { event: 'action' },
        limits: { legendaryCost: 2, perRound: 1 },
        perform: { kind: 'attack', attack: 'хВіСт' },
        effects: [{ kind: 'note', text: 'Рух перед атакою' }],
    } as never);

    it('resolves the attack by name and spends the ability cost and usage', async () => {
        const out = await legendaryMutation(
            dm(dragonOf({ resolvedAbilities: [linked] })),
            ability(linked.key, ['hero'])
        );

        expect(
            find(out.participants, 'hero').combatStats.currentHp
        ).toBeLessThan(20);
        expect(
            find(out.participants, 'dragon').battleData.legendary?.actionsLeft
        ).toBe(1);
        expect(
            find(out.participants, 'dragon').battleData.abilityUsage?.[
                linked.key
            ].round
        ).toBe(1);
        expect(find(out.participants, 'dragon').actionFlags.hasUsedAction).toBe(
            false
        );
    });

    it('rejects unresolved references and exhausted limits without spending', async () => {
        const broken = {
            ...linked,
            perform: { kind: 'attack' as const, attack: 'missing' },
        };

        const actor = dragonOf({ resolvedAbilities: [broken] });

        await expect(
            legendaryMutation(dm(actor), ability(linked.key, ['hero']))
        ).rejects.toMatchObject({ code: 'action_rejected' });
        expect(actor.battleData.legendary?.actionsLeft).toBe(3);

        const used = dragonOf({
            resolvedAbilities: [linked],
            abilityUsage: {
                [linked.key]: { battle: 1, round: 1, turn: 1, lastRound: 1 },
            },
        });

        await expect(
            legendaryMutation(dm(used), ability(linked.key, ['hero']))
        ).rejects.toMatchObject({ code: 'ability_limit' });
    });

    it('refuses a linked spell: it is cast through the spell dialog', async () => {
        const linkedSpell = {
            ...linked,
            perform: { kind: 'spell' as const, spellId: 'fear' },
        };

        await expect(
            legendaryMutation(
                dm(dragonOf({ resolvedAbilities: [linkedSpell] })),
                ability(linkedSpell.key)
            )
        ).rejects.toMatchObject({ message: D20_ERRORS.LEGENDARY_VIA_SPELL });
        expect(spell).not.toHaveBeenCalled();
    });
});

it('linked attack respects its condition and cooldown without spending', async () => {
    const linked = resolved({
        id: 'pounce',
        name: 'Pounce',
        trigger: { event: 'action' },
        limits: { legendaryCost: 1, cooldownRounds: 2 },
        condition: { type: 'hpBelow', who: 'self', percent: 50 },
        perform: { kind: 'attack', attack: 'Хвіст' },
        effects: [{ kind: 'note', text: 'Move' }],
    });

    const actor = dragonOf({ resolvedAbilities: [linked] });

    await expect(
        legendaryMutation(dm(actor), ability(linked.key, ['hero']))
    ).rejects.toMatchObject({ code: 'action_rejected' });
    expect(actor.battleData.legendary?.actionsLeft).toBe(3);

    const cooling = dragonOf({
        resolvedAbilities: [{ ...linked, condition: undefined }],
        abilityUsage: {
            [linked.key]: { battle: 1, round: 0, turn: 0, lastRound: 1 },
        },
    });

    await expect(
        legendaryMutation(dm(cooling), ability(linked.key, ['hero']))
    ).rejects.toMatchObject({ code: 'ability_limit' });
});
