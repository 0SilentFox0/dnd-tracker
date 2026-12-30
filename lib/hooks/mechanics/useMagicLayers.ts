'use client';

import { useQuery } from '@tanstack/react-query';

import { getMagicFacts } from '@/lib/api/rules';
import { campaignKeys } from '@/lib/hooks/campaigns/keys';
import type { RulesFormState } from '@/lib/hooks/rules-form';
import { magicConflictFacts } from '@/lib/utils/rules/magic-layers/conflict-facts';
import {
    type LayerConflict,
    magicLayerConflicts,
} from '@/lib/utils/rules/magic-layers/conflicts';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { limitOf } from '@/lib/utils/rules/systems/limits';
import { isInstalled } from '@/lib/utils/rules/systems/lookup';

export function useMagicLayers(form: RulesFormState) {
    const { campaignId, data } = form;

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

    const conflictFacts = facts && magicConflictFacts(data, facts);

    const conflicts: LayerConflict[] = conflictFacts
        ? magicLayerConflicts(data, conflictFacts)
        : [];

    return {
        layers,
        set: (patch: Partial<MagicLayersRules>) =>
            form.set('magicLayers', { ...data.magicLayers, ...patch }),
        hasTable,
        /** How many rows the level tables have */
        ranks: limitOf(magic ? data : undefined, 'spellRank').max,
        /** The engine of the draft's base is there to read */
        ready: !!magic,
        /** Set where the base prices a spell by its own weight */
        weighing: magic?.spellWeight,
        /** A base with a test of its own and no weights shows its layers without editing them */
        readOnly: !!magic?.tested && !magic.spellWeight,
        conflicts,
        hero,
    };
}

export type MagicLayersState = ReturnType<typeof useMagicLayers>;
