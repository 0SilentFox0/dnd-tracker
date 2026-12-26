import { useNoClassMode } from './compose';
import { systemUiOf } from './lookup';

import { useCampaignSystemSelection } from '@/lib/hooks/campaigns';
import type { SystemSelection } from '@/lib/utils/rules/systems/catalog';
import type { HeroClassMode } from '@/types/characters/hero-classes';

/** The hook behind it belongs to the system, so the system must be known at the first render and stay the same */
export function useHeroClassMode(
    campaignId: string,
    known?: SystemSelection
): HeroClassMode {
    const selected = useCampaignSystemSelection(campaignId);

    const system = known ?? selected;

    const useClassMode =
        (system && systemUiOf(system.key, system.modules).hero?.useClassMode) ??
        useNoClassMode;

    return useClassMode(campaignId);
}
