import {
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle/scene/context/useBattleScene';
import { useCharacterSheet } from '@/lib/hooks/characters';
import { canPay } from '@/lib/utils/battle/economy/access';
import { GEAR_COST } from '@/lib/utils/battle/economy/costs';
import type { BattleParticipant } from '@/types/battle';

export function useGearSwap(
    hero: BattleParticipant,
    done: { onOpenChange: (open: boolean) => void; onDone: () => void }
) {
    const { campaignId, battle } = useBattleSceneData();

    const {
        actions: { swapGear },
    } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const sheet = useCharacterSheet(campaignId, hero.basicInfo.sourceId);

    const apply = async () => {
        try {
            await swapGear.mutateAsync({ participantId: hero.basicInfo.id });
        } catch {
            return;
        }

        done.onOpenChange(false);
        done.onDone();
    };

    return {
        campaignId,
        characterId: hero.basicInfo.sourceId,
        sheet,
        apply,
        isPending: pending.has('swapGear'),
        canApply: canPay(hero, GEAR_COST, battle.rules),
    };
}
