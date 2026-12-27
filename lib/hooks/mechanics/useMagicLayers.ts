'use client';

import { useQuery } from '@tanstack/react-query';

import { getMagicFacts } from '@/lib/api/rules';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { useCampaignRules } from '@/lib/hooks/campaigns/rules/useCampaignRules';
import type { RulesFormState } from '@/lib/hooks/rules-form';
import {
    type LayerConflict,
    magicLayerConflicts,
} from '@/lib/utils/rules/magic-layers/conflicts';
import { rollBonusOf } from '@/lib/utils/rules/magic-layers/roll';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';

export function useMagicLayers(form: RulesFormState) {
    const { campaignId, data } = form;

    const view = useCampaignRules(campaignId).data;

    const facts = useQuery({
        queryKey: campaignKeys.magicFacts(campaignId),
        queryFn: () => getMagicFacts(campaignId),
    }).data;

    const layers = data.magicLayers;

    // a base just picked in the draft may still be on its way
    const magic = isInstalled(data.system)
        ? ruleSystemOf(data).magic
        : undefined;

    const hero = magic ? facts?.hero : undefined;

    const hasTable = !magic || !!magic.resource;

    const rollBonus = hero ? rollBonusOf(data, hero) : undefined;

    const conflicts: LayerConflict[] = facts && magic
        ? magicLayerConflicts(data, {
              abilities: facts.abilities,
              lowestMaxHp: facts.lowestMaxHp,
              hasTable,
              rollBonus,
              ...(hero && {
                  top: Math.max(
                      0,
                      ...Object.keys(hero.spellcasting.spellSlots).map(Number)
                  ),
              }),
          })
        : [];

    return {
        layers,
        set: (patch: Partial<MagicLayersRules>) =>
            form.set('magicLayers', { ...layers, ...patch }),
        hasTable,
        /** The engine of the draft's base is there to read */
        ready: !!magic,
        /** A base with a test of its own shows its layers without editing them */
        readOnly: !!magic?.tested,
        /** Unknown until the rules are read, so the payment stays shut till then */
        paymentLocked: !view || !!view.hasCharacters,
        hasCharacters: !!view?.hasCharacters,
        conflicts,
        hero,
    };
}

export type MagicLayersState = ReturnType<typeof useMagicLayers>;
