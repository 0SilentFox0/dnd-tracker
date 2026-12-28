import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import type { Ruleset } from '@/lib/utils/rules/schema';

const PAYMENT: Record<Ruleset['magicLayers']['payment'], string> = {
    system: 'as the rule system says',
    mana: 'a shared mana reserve',
    copies: 'prepared copies of spells',
    charges: 'uses per spell',
    health: 'hit points',
    scale: 'a campaign scale',
    none: 'nothing',
};

/** Absent when spells are paid as the system says */
export function magicPromptLine(rules: Ruleset): string | undefined {
    const { payment, shortfall, roll, mana } = layersInForce(rules);

    if (payment === 'system' && shortfall === 'refuse' && !roll)
        return undefined;

    return [
        `Spell payment in this campaign: heroes pay with ${PAYMENT[payment]}`,
        payment === 'mana' && mana.name ? `, called "${mana.name}"` : '',
        shortfall === 'health' && payment !== 'health' && payment !== 'none'
            ? '; health may pay a shortfall'
            : '',
        roll ? `; a spell from level ${roll.fromLevel} needs a roll` : '',
        '. Monsters are not affected.',
    ].join('');
}
