import { ParticipantSide } from '@/lib/constants/battle';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { BattleParticipant } from '@/types/battle';

const base = createMockParticipant();

export function participant(
    id: string,
    over: Partial<BattleParticipant['basicInfo']> = {},
    rest: Partial<BattleParticipant> = {}
) {
    return createMockParticipant({
        basicInfo: {
            ...base.basicInfo,
            id,
            sourceId: id,
            battleId: 'b1',
            ...over,
        },
        ...rest,
    });
}

export const hero = participant('hero', { controlledBy: 'user-1' });

export const goblin = participant('gob', {
    side: ParticipantSide.ENEMY,
    controlledBy: 'dm',
    name: 'Гоблін',
});

export function context(
    over: Partial<BattleMutationContext> = {}
): BattleMutationContext {
    return {
        scene: {
            id: 'b1',
            campaignId: 'c1',
            status: 'active',
            round: 1,
            turnIndex: 0,
            version: 2,
            eventSeq: 3,
            pendingChoice: null,
            startedAt: null,
            completedAt: null,
        },
        meta: {
            name: 'Бій',
            description: null,
            setup: [],
            friendlyFire: false,
            rules: DEFAULT_RULES,
            critChoiceByDm: false,
            map: null,
            createdAt: new Date(),
        },
        participants: [hero, goblin],
        pending: [],
        userId: 'user-1',
        isDM: false,
        ...over,
    };
}
