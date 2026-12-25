import { expect, it, vi } from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType } from '@/lib/constants/battle';
import {
    context,
    goblin,
    hero,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { attackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import {
    pendingMoraleOf,
    withPendingMorale,
} from '@/systems/morale/rules/state';

const written = vi.hoisted(() => ({ note: { n: 1 } }));

vi.mock(
    '@/lib/utils/battle/attack-phase/run-attack-phase',
    async (importOriginal) => {
        const real =
            await importOriginal<
                typeof import('@/lib/utils/battle/attack-phase/run-attack-phase')
            >();

        return {
            ...real,
            runAttackPhase: (
                args: Parameters<typeof real.runAttackPhase>[0]
            ) => {
                const { key, data } = args.sceneState as {
                    key: string;
                    data: { ext: object };
                };

                return {
                    ...real.runAttackPhase(args),
                    sceneState: {
                        key,
                        data: { ext: { ...data.ext, ...written } },
                    },
                };
            },
        };
    }
);

const sword = {
    id: 'sword',
    name: 'sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const attacker = {
    ...hero,
    battleData: { ...hero.battleData, attacks: [sword] },
};

it('what the attack writes into the scene state survives the turn it ends', async () => {
    const sceneState = withPendingMorale(undefined, {
        participantId: 'hero',
        d10Roll: 5,
        moraleResult: {
            shouldSkipTurn: false,
            hasExtraTurn: false,
            moralePositive: false,
            message: '',
        },
    });

    const base = context({ participants: [attacker, goblin] });

    const out = await attackMutation(
        { ...base, scene: { ...base.scene, sceneState } },
        {
            attackerId: hero.basicInfo.id,
            targetId: goblin.basicInfo.id,
            attackId: 'sword',
            d20Roll: 15,
            damageRolls: [3],
            endTurn: true,
        } as never
    );

    const after = out.scene?.sceneState ?? undefined;

    expect(after?.data).toMatchObject({ ext: written });
    expect(pendingMoraleOf(after)).toBeNull();
});
