import { bakedStatSources } from '@/lib/utils/abilities/build/bake';
import {
    attackDamageModifier,
    attackRollModifier,
    collectModifiers,
    sheetLineKey,
    statWithModifiers,
} from '@/lib/utils/battle/kit';
import {
    abilityLabel,
    asSource,
    labelParts,
} from '@/lib/utils/characters/sheet/line-parts';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import { signed } from '@/lib/utils/common/format';
import type { AttackParts } from '@/lib/utils/rules/systems/types';
import { classArmorBase } from '@/systems/d20/rules/classes/armor-class';
import { isClassModeHero } from '@/systems/d20/rules/damage-model';
import type { BattleParticipant } from '@/types/battle';
import type { SheetLine, SheetTotal } from '@/types/character-sheet';
import type { AbilityKey } from '@/types/characters';

export const d20AttackParts: AttackParts = ({
    participant: p,
    attack,
    rules,
    statKey,
}) => ({
    toHit: [
        {
            label: abilityLabel(statKey),
            suffix: p.abilities.primaryAbility ? ' ★' : undefined,
            value: signed(attackRollModifier(p, attack, rules)),
            source: 'ability',
        },
        {
            label: sheetLineKey('proficiency'),
            value: signed(p.abilities.proficiencyBonus ?? 0),
            source: 'proficiency',
        },
    ],
    damage: [
        {
            label: abilityLabel(statKey),
            value: signed(attackDamageModifier(p, attack, rules)),
            source: 'ability',
        },
    ],
});

export function abilityLines(
    p: BattleParticipant,
    key: AbilityKey,
    base: number
): SheetLine[] {
    return [
        { label: sheetLineKey('base'), value: String(base), source: 'base' },
        ...bakedStatSources(p, key).map((s) => ({
            ...labelParts(s.label),
            value: signed(s.value),
            source: asSource(s.sourceType),
        })),
    ];
}

export function armorTotal(p: BattleParticipant): SheetTotal {
    const mods = collectModifiers([p], p.basicInfo.id, { stat: 'armor' });

    const base: SheetLine[] = isClassModeHero(p)
        ? classArmorBase(p).lines
        : [
              {
                  label: sheetLineKey('base'),
                  value: String(p.combatStats.armorClass),
                  source: 'base',
              },
          ];

    return {
        total: statWithModifiers(
            [p],
            p.basicInfo.id,
            'armor',
            p.combatStats.armorClass
        ),
        lines: [
            ...base,
            ...mods.entries.flatMap((e) => [
                ...(e.flat
                    ? [
                          {
                              ...labelParts(e.label),
                              value: signed(e.flat),
                              source: asSource(e.sourceType),
                          },
                      ]
                    : []),
                ...(e.percent
                    ? [
                          {
                              ...labelParts(e.label),
                              value: `${signed(e.percent)}%`,
                              source: asSource(e.sourceType),
                          },
                      ]
                    : []),
            ]),
        ],
    };
}

export const checkBonus = (score: number, proficient: boolean, prof: number) =>
    getAbilityModifier(score) + (proficient ? prof : 0);
