import { characterBaseHp } from './hero-hp';

import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { ownColumnsOf, statProfileOf } from '@/lib/utils/rules/systems/stats';
import type { HeroFigures } from '@/types/campaigns';

interface HeroFigureRow {
    level: number;
    armorClass: number;
    speed: number;
    constitution: number;
    archetype?: string | null;
    characteristics?: unknown;
}

/** The numbers a short hero card shows; hit points stand in for the armour class a system does not have */
export function heroFigures(
    row: HeroFigureRow,
    rules: Ruleset,
    builtMaxHp?: number
): HeroFigures {
    const system = ruleSystemOf(rules);

    const own = ownColumnsOf(system, row);

    const armorClass = own('armorClass');

    const { move } = statProfileOf(system, row, rules);

    return {
        level: own('level'),
        armorClass,
        speed: own('speed'),
        figures: [
            ...(armorClass === null
                ? [
                      {
                          label: system.progression.hpLabel.chip,
                          value:
                              builtMaxHp ??
                              characterBaseHp(row, {
                                  rules,
                                  characteristics: row.characteristics,
                              }).total,
                      },
                  ]
                : []),
            ...(move ? [move] : []),
        ],
    };
}
