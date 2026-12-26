import { describe, expect, it } from 'vitest';

import { context, goblin, participant } from './fixtures';

import '@/lib/server/systems/registry';
import { AttackType } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import { abilityActionMutation } from '@/lib/server/battles/mutations/ability-action/ability-action-mutation';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { bonusActionMutation } from '@/lib/server/battles/mutations/bonus-action/bonus-action-mutation';
import { makeEffect, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const strike = resolved({
    id: 'st',
    trigger: { event: 'action' },
    effects: [{ kind: 'changeScale', scale: 'courage', op: 'add', amount: 1 }],
});

const bonus = resolved({
    id: 'bn',
    trigger: { event: 'bonusAction' },
    effects: [
        {
            kind: 'changeScale',
            scale: 'courage',
            op: 'add',
            amount: 1,
            target: 'eventTarget',
        },
    ],
});

const sword = {
    id: 'sword',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d8',
    damageType: 'slashing',
};

const make = (over: Partial<BattleParticipant['battleData']> = {}) => {
    const base = participant('hero', { controlledBy: 'user-1' });

    return {
        ...base,
        battleData: {
            ...base.battleData,
            attacks: [sword],
            resolvedAbilities: [strike, bonus],
            ...over,
        },
    } as BattleParticipant;
};

const code = (run: Promise<unknown>) =>
    run.then(
        () => undefined,
        (e: { code?: string }) => e.code
    );

const attack = (h: BattleParticipant) =>
    attackMutation(
        context({ participants: [h, goblin] }),
        attackBodySchema.parse({
            attackerId: 'hero',
            targetId: 'gob',
            attackId: 'sword',
            d20Roll: 15,
            damageRolls: [4],
        })
    );

describe('restricted extra action', () => {
    it('Haste-restricted: an ability action is rejected, an attack passes', async () => {
        const h = make({ restrictedActions: { only: ['attack1'], left: 1 } });

        expect(
            await code(
                abilityActionMutation(context({ participants: [h, goblin] }), {
                    participantId: 'hero',
                    abilityKey: strike.key,
                })
            )
        ).toBe('action_rejected');

        expect(await code(attack(h))).toBeUndefined();
    });

    it('Haste-restricted: attack is rejected when only dash is allowed', async () => {
        const h = make({ restrictedActions: { only: ['dash'], left: 1 } });

        expect(await code(attack(h))).toBe('action_rejected');
    });

    it('Slow: an action spends the bonus action, so a bonus ability is rejected', async () => {
        const slow = makeEffect('slow', {
            type: 'debuff',
            effects: [{ type: 'action_or_bonus', value: 100 }],
        });

        const h = make({ activeEffects: [slow] });

        const done = await abilityActionMutation(
            context({ participants: [h, goblin] }),
            { participantId: 'hero', abilityKey: strike.key }
        );

        const after = done.participants.find(
            (p) => p.basicInfo.id === 'hero'
        ) as BattleParticipant;

        expect(after.actionFlags.hasUsedBonusAction).toBe(true);

        expect(
            await code(
                bonusActionMutation(
                    context({ participants: done.participants }),
                    {
                        participantId: 'hero',
                        abilityKey: bonus.key,
                        targetParticipantId: 'hero',
                    }
                )
            )
        ).toBe('action_used');
    });

    it('forced flee leaves the attack and the bonus action unavailable', async () => {
        const base = make();

        const h: BattleParticipant = {
            ...base,
            actionFlags: {
                ...base.actionFlags,
                hasUsedAction: true,
                hasUsedBonusAction: true,
            },
            battleData: {
                ...base.battleData,
                forcedAction: { action: 'flee', sourceId: 'gob' },
            },
        };

        expect(await code(attack(h))).toBe('action_used');

        expect(
            await code(
                bonusActionMutation(context({ participants: [h, goblin] }), {
                    participantId: 'hero',
                    abilityKey: bonus.key,
                    targetParticipantId: 'hero',
                })
            )
        ).toBe('action_used');
    });
});
