import type { ChoiceSelections } from '@/lib/utils/characters/choices/selections';
import { grantPoolKey, spellGrantFields } from '@/lib/utils/items/pools';
import type { HeroBuild } from '@/lib/utils/rules/systems/types';
import type { SelectedSpellGrant } from '@/types/choices';
import type { LogLine } from '@/types/text';

// Pools are keyed and compared by label, so an origin ref collapses to its content name.
const poolLabelOf = (label: LogLine): string =>
    typeof label === 'string'
        ? label
        : String(label.params?.name ?? label.message);

const poolKeyOf = ({ sourceKey, grantPolicy }: SelectedSpellGrant) =>
    grantPoolKey(sourceKey, grantPolicy.sharedPool);

/** Spells the picks let a hero cast beside the slots, with the pools they spend */
export function pickedSpellGrants(
    selections: ChoiceSelections | null,
    proficiencyBonus: number
): Pick<HeroBuild, 'spellGrants' | 'pools'> {
    const picked = selections?.spellGrants ?? [];

    const pools: HeroBuild['pools'] = {};

    for (const grant of picked) {
        const { uses, rest } = grant.grantPolicy;

        const max = uses === 'proficiency' ? proficiencyBonus : uses;

        if (max > 0)
            pools[poolKeyOf(grant)] = {
                label: poolLabelOf(grant.label),
                max,
                rest,
            };
    }

    const spellGrants = picked.map((grant) => {
        const { spellId, label, sourceKey, grantPolicy } = grant;

        const limited =
            grantPolicy.uses === 'proficiency' || grantPolicy.uses > 0;

        return {
            spellId,
            key: sourceKey,
            label,
            via: grantPolicy.via ?? ('grant' as const),
            ...(limited && { pool: poolKeyOf(grant), cost: 1 }),
            ...spellGrantFields({ castLevel: grantPolicy.castLevel }),
            ...(grantPolicy.dcAbility && { dcAbility: grantPolicy.dcAbility }),
        };
    });

    return { spellGrants, pools };
}
