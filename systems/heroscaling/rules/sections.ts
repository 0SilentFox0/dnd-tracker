import { z } from 'zod';

import { AttackType } from '@/lib/constants/battle';
import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { type SectionsContribution } from '@/lib/utils/battle/kit';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';
import { itemsFromShape } from '@/lib/utils/systems-kit/rules';
import { getHeroDamageDiceForLevel } from '@/systems/heroscaling/constants/level-dice';

const level = z.string().regex(/^([1-9]|1\d|20)$/);

const DiceTable = boundedRecord(
    z.string().regex(/^\d+d\d+([+-]\d+d\d+)*$/),
    MAX_CLASS_LEVEL,
    level
);

export const HeroScalingRulesSchema = z.strictObject({
    meleeDiceByLevel: DiceTable.nullable(),
    rangedDiceByLevel: DiceTable.nullable(),
    hpBaseLevels: z.number().int().min(0).max(10),
    hpConCoefficient: z.number().min(0).max(5),
});

export type HeroScalingRules = z.output<typeof HeroScalingRulesSchema>;

export const DEFAULT_HERO_SCALING_RULES: HeroScalingRules = {
    meleeDiceByLevel: null,
    rangedDiceByLevel: null,
    hpBaseLevels: 3,
    hpConCoefficient: 1.5,
};

declare module '@/lib/utils/rules/section-shapes' {
    interface RulesetExtensions {
        heroScaling: HeroScalingRules;
    }
}

type DiceTableValue = Record<string, string> | null;

const fillDiceTable = (
    table: DiceTableValue,
    type: AttackType
): DiceTableValue =>
    table &&
    Object.fromEntries(
        Array.from({ length: MAX_CLASS_LEVEL }, (_, i) => i + 1).map((l) => [
            l,
            table[l]?.trim() || getHeroDamageDiceForLevel(l, type),
        ])
    );

export const HEROSCALING_SECTIONS: SectionsContribution = {
    sections: {
        heroScaling: {
            owner: 'heroscaling',
            group: 'heroes',
            mechanic: true,
            labels: 'rulesHeroScaling',
            book: null,
            items: itemsFromShape(
                HeroScalingRulesSchema.shape,
                DEFAULT_HERO_SCALING_RULES
            ),
            prepareSave: (value) => ({
                ...value,
                meleeDiceByLevel: fillDiceTable(
                    value.meleeDiceByLevel as DiceTableValue,
                    AttackType.MELEE
                ),
                rangedDiceByLevel: fillDiceTable(
                    value.rangedDiceByLevel as DiceTableValue,
                    AttackType.RANGED
                ),
            }),
        },
    },
};
