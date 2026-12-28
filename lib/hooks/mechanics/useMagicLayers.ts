'use client';

import { useQuery } from '@tanstack/react-query';

import { getMagicFacts } from '@/lib/api/rules';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import { useCampaignRules } from '@/lib/hooks/campaigns/rules/useCampaignRules';
import type { RulesFormState } from '@/lib/hooks/rules-form';
import { topSlotLevel } from '@/lib/utils/battle/spell/pay/add-slots';
import {
    type LayerConflict,
    magicLayerConflicts,
} from '@/lib/utils/rules/magic-layers/conflicts';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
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

    // a base just picked in the draft may still be on its way
    const magic = isInstalled(data.system)
        ? ruleSystemOf(data).magic
        : undefined;

    const layers = magic ? layersInForce(data) : data.magicLayers;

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
                  top: topSlotLevel(hero.spellcasting.spellSlots),
              }),
          })
        : [];

    return {
        layers,
        set: (patch: Partial<MagicLayersRules>) =>
            form.set('magicLayers', { ...data.magicLayers, ...patch }),
        hasTable,
        /** The engine of the draft's base is there to read */
        ready: !!magic,
        /** Set where the base prices a spell by its own weight */
        weighing: magic?.spellWeight,
        /** A base with a test of its own and no weights shows its layers without editing them */
        readOnly: !!magic?.tested && !magic.spellWeight,
        /** Unknown until the rules are read, so the payment stays shut till then */
        paymentLocked: !view || !!view.hasCharacters,
        hasCharacters: !!view?.hasCharacters,
        conflicts,
        hero,
    };
}

export type MagicLayersState = ReturnType<typeof useMagicLayers>;
