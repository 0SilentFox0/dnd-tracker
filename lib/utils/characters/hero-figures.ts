import { characterBaseHp } from './hero-hp';

import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { ownColumnsOf, statProfileOf } from '@/lib/utils/rules/systems/stats';
import type { HeroFigures } from '@/types/campaign/campaigns';

interface HeroFigureRow {
    level: number;
    armorClass: number;
    speed: number;
    constitution: number;
    archetype?: string | null;
    characteristics?: unknown;
}

/** The numbers a short hero card shows, as the built hero has them; hit points stand in for the armour class a system does not have */
export function heroFigures(
    row: HeroFigureRow,
    rules: Ruleset,
    built?: { maxHp?: number; armorClass?: number; speed?: number }
): HeroFigures {
    const system = ruleSystemOf(rules);

    const own = ownColumnsOf(system, row);

    const stored = own('armorClass');

    const armorClass = stored === null ? null : (built?.armorClass ?? stored);

    const speed = own('speed');

    const { move } = statProfileOf(system, row, rules);

    return {
        level: own('level'),
        armorClass,
        speed: speed === null ? null : (built?.speed ?? speed),
        figures: [
            ...(armorClass === null
                ? [
                      {
                          label: system.progression.hpLabel.chip,
                          value:
                              built?.maxHp ??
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
