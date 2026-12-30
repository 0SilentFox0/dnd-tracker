import { chargesResource } from './charges';
import type { PricedSpell } from './choice';
import { copiesResource } from './copies';
import { healthResource, withHealth } from './health';
import { manaResource } from './mana';
import { ownPayOf } from './own-pay';
import { reserveResource } from './reserve';
import { scaleResource } from './scale';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import { byRank } from '@/lib/utils/rules/magic-layers/ranks';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { RuleSystemMagicResource } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

export { manaLeft } from './mana';

type ResourceRules = Pick<Ruleset, 'system'> &
    Partial<Pick<Ruleset, 'magicLayers' | 'scales'>>;

function freeResource(layer: CastLayer): RuleSystemMagicResource {
    return reserveResource({
        layer,
        prefix: 'pay',
        unit: 'mana',
        quote: () => ({ need: 0, have: 0, payable: true }),
        take: (caster) => caster,
        label: () => textRef('battleWizards.spell.pay.free'),
        paid: () => null,
        remaining: () => 0,
        hasAvailable: () => true,
    });
}

function layerResource(
    layer: CastLayer,
    rules: ResourceRules
): RuleSystemMagicResource | undefined {
    const layers = rules.magicLayers ?? MAGIC_LAYERS_DEFAULTS;

    switch (layer.pay) {
        case 'system':
            return ruleSystemOf(rules).magic.resource;
        case 'mana':
            return manaResource(
                layer,
                layers.mana.name,
                layer.weight && ruleSystemOf(rules).magic.spellWeight?.label
            );
        case 'copies':
            return copiesResource(layer);
        case 'charges':
            return chargesResource(layer, byRank(rules, layers));
        case 'health':
            return healthResource(layer);
        case 'scale':
            return scaleResource(layer, rules);
        case 'none':
            return freeResource(layer);
    }
}

/** The base's own resource of the spell, else what the hero is marked with; `null`: their spells in general */
export function castResourceOf(
    rules: ResourceRules,
    caster: BattleParticipant,
    spell: PricedSpell | null
): RuleSystemMagicResource | undefined {
    const own = ownPayOf(rules, spell);

    if (own) return own;

    const layer = caster.spellcasting?.layer;

    if (!layer || caster.basicInfo.sourceType === ParticipantSourceType.UNIT)
        return ruleSystemOf(rules).magic.resource;

    const main = layerResource(layer, rules);

    const falls =
        layer.shortfall === 'health' &&
        layer.pay !== 'health' &&
        layer.pay !== 'none';

    return main && falls ? withHealth(main, layer) : main;
}
