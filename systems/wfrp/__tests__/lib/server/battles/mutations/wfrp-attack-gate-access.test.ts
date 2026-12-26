import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { attackBodySchema } from '@/lib/schemas/battle/battles';
import {
    context,
    participant,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { BattleAccessError } from '@/lib/utils/battle/store';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState } from '@/systems/wfrp/rules/state';
import type { BattleParticipant } from '@/types/battle';

const armed = (id: string, controlledBy: string): BattleParticipant => {
    const p = participant(id, { controlledBy });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS),
        },
        battleData: {
            ...p.battleData,
            attacks: [
                {
                    id: 'sword',
                    name: 'Sword',
                    type: AttackType.MELEE,
                    attackBonus: 0,
                    damageDice: '',
                    damageType: 'slashing',
                },
            ],
        },
    };
};

const warded = (): BattleParticipant => {
    const p = participant('gob', {
        side: ParticipantSide.ENEMY,
        controlledBy: 'dm',
    });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS),
        },
        battleData: {
            ...p.battleData,
            activeEffects: [
                {
                    id: 'ward',
                    name: 'Ward',
                    type: 'buff',
                    duration: 3,
                    effects: [],
                    appliedAt: { round: 1, timestamp: new Date(0) },
                    granted: {
                        abilities: [
                            {
                                id: 'ward',
                                name: 'Ward',
                                trigger: { event: 'passive' },
                                conditions: [],
                                target: 'self',
                                effects: [
                                    { kind: 'wfrpAttackGate', test: 'cool' },
                                ],
                            },
                        ],
                    },
                },
            ] as unknown as BattleParticipant['battleData']['activeEffects'],
        },
    };
};

const attack = (
    attackerId: string,
    actor: { userId: string; isDM?: boolean },
    turnIndex = 0
) => {
    const base = context({
        participants: [
            armed('hero', 'user-1'),
            armed('other', 'user-2'),
            warded(),
        ],
        userId: actor.userId,
        isDM: actor.isDM ?? false,
        rng: () => 0.99,
    });

    const ctx = {
        ...base,
        scene: { ...base.scene, turnIndex },
        meta: { ...base.meta, rules: WFRP_RULES },
    };

    const before = structuredClone(ctx.participants);

    return {
        ctx,
        before,
        out: createAttackMutation()(
            ctx,
            attackBodySchema.parse({
                attackerId,
                targetId: 'gob',
                attackId: 'sword',
                d20Roll: 50,
                damageRolls: [],
            })
        ),
    };
};

const gateFailed = (participants: BattleParticipant[], id: string) => {
    const p = participants.find((x) => x.basicInfo.id === id);

    return p && wfrpState(p).gateFailed;
};

describe('attack gate: only the controller may roll it', () => {
    it.each([
        ['on the turn of that attacker', 1],
        ['off the turn of that attacker', 0],
    ])("403 for someone else's attackerId %s", async (_name, turnIndex) => {
        const { ctx, before, out } = attack(
            'other',
            { userId: 'user-1' },
            turnIndex
        );

        await expect(out).rejects.toBeInstanceOf(BattleAccessError);
        await expect(out).rejects.toMatchObject({ status: 403 });
        expect(ctx.participants).toEqual(before);
    });

    it('the controller on their turn still fails the gate and keeps the mark', async () => {
        const { out } = attack('hero', { userId: 'user-1' });

        expect(gateFailed((await out).participants, 'hero')).toEqual(['gob']);
    });

    it('the DM still rolls the gate for any attacker on its turn', async () => {
        const { out } = attack('other', { userId: 'dm', isDM: true }, 1);

        expect(gateFailed((await out).participants, 'other')).toEqual(['gob']);
    });
});
