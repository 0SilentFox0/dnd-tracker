import { chargesResource } from './charges';
import { copiesResource } from './copies';
import { healthResource, withHealth } from './health';
import { manaResource } from './mana';
import { priceOf } from './price';
import { reserveResource } from './reserve';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { RuleSystemMagicResource } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';

export { manaLeft } from './mana';

type ResourceRules = Pick<Ruleset, 'system'> &
    Partial<Pick<Ruleset, 'magicLayers'>>;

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

/** Refuses every leveled cast until a scale can pay, rather than letting it through free */
function scaleResource(layer: CastLayer): RuleSystemMagicResource {
    return reserveResource({
        layer,
        prefix: 'pay',
        unit: 'scale',
        quote: (_, choice, level) => ({
            need: priceOf(layer, choice, level).pay,
            have: 0,
            payable: false,
        }),
        take: (caster) => caster,
        label: () => textRef('battleWizards.spell.pay.noScale'),
        paid: () => null,
        remaining: () => 0,
        hasAvailable: () => false,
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
            return manaResource(layer, layers.mana.name);
        case 'copies':
            return copiesResource(layer);
        case 'charges':
            return chargesResource(layer, layers);
        case 'health':
            return healthResource(layer);
        case 'scale':
            return scaleResource(layer);
        case 'none':
            return freeResource(layer);
    }
}

/** What pays for the caster's spells: the system's resource unless the campaign marked the hero otherwise */
export function castResourceOf(
    rules: ResourceRules,
    caster: BattleParticipant
): RuleSystemMagicResource | undefined {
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
