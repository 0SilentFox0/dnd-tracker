import { d20HalfProficiency } from './half-proficiency';
import { abilityLines, armorTotal, checkBonus } from './lines';

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { effectiveSkillLevels } from '@/lib/constants/characters/skill-levels';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import type {
    SheetBlock,
    SheetBlockCtx,
    SheetBlockPart,
} from '@/lib/utils/rules/systems/types';
import { slotLevels } from '@/lib/utils/systems-kit/battle-view';
import { abilityLabel } from '@/lib/utils/systems-kit/hero';
import { D20_SKILLS } from '@/systems/d20/constants/skills';
import { classTableLines } from '@/systems/d20/rules/classes/columns';
import { hitDiceLabel } from '@/systems/d20/rules/classes/derive';
import { d20Entries } from '@/systems/d20/rules/classes/entries';
import { buildClassProgression } from '@/systems/d20/rules/classes/progression';
import { pactSlot } from '@/systems/d20/rules/magic/pact-slot';

const saveFlags = (raw: unknown) =>
    raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<string, boolean>)
        : {};

const proficiencyList = (raw: unknown) =>
    raw && typeof raw === 'object'
        ? Object.values(raw as Record<string, unknown>).flatMap((v) =>
              Array.isArray(v) ? v.map(String) : []
          )
        : [];

function sheetMagic({
    participant: { spellcasting },
    character,
}: SheetBlockCtx): SheetBlockPart['magic'] {
    const { spellSaveDC, spellAttackBonus } = spellcasting;

    return character.spellcastingAbility &&
        spellSaveDC != null &&
        spellAttackBonus != null
        ? {
              ability: character.spellcastingAbility as AbilityKey,
              saveDC: spellSaveDC,
              attackBonus: spellAttackBonus,
          }
        : null;
}

export const d20SheetBlock: SheetBlock = (ctx) => {
    const { participant: p, character: c, attacks, choices } = ctx;

    const classes = ctx.classes && [...d20Entries(ctx.classes)];

    const prof = p.abilities.proficiencyBonus;

    const scores = Object.fromEntries(
        ABILITY_KEYS.map((k) => [k, p.abilities[k]])
    ) as Record<AbilityKey, number>;

    const primary = p.abilities.primaryAbility ?? null;

    const manualSaves = saveFlags(c.savingThrows);

    const isSaveProficient = (key: AbilityKey) =>
        !!manualSaves[key] || !!p.abilities.saveProficiencies?.includes(key);

    const skillLevels = effectiveSkillLevels(
        c.skills,
        d20HalfProficiency(classes ?? []) ? D20_SKILLS.map((s) => s.id) : []
    );

    const skills = D20_SKILLS.map(({ id: key, ability }) => {
        const level = skillLevels[key] ?? 0;

        const proficient = level >= 1 || !!choices?.skills.has(key);

        const half = !proficient && level === 0.5;

        const expertise =
            proficient && (level === 2 || !!choices?.expertise.has(key));

        return {
            key,
            label: `gameTerms.dndSkills.${key}`,
            ability,
            proficient,
            bonus: checkBonus(
                scores[ability],
                proficient || half,
                proficient
                    ? expertise
                        ? prof * 2
                        : prof
                    : Math.floor(prof / 2)
            ),
            ...(expertise && { expertise: true as const }),
            ...(half && { half: true as const }),
        };
    });

    const passive = (key: string) =>
        10 + (skills.find((s) => s.key === key)?.bonus ?? 0);

    return {
        abilities: ABILITY_KEYS.map((key) => ({
            key,
            score: scores[key],
            mod: getAbilityModifier(scores[key]),
            isPrimary: primary === key,
            lines: abilityLines(p, key, c[key]),
        })),
        primaryAbility: primary,
        proficiency: prof,
        armorClass: armorTotal(p),
        proficiencies: [
            ...new Set([
                ...proficiencyList(c.proficiencies),
                ...(choices?.tools ?? []),
            ]),
        ],
        bestToHit: attacks?.length
            ? Math.max(...attacks.map((a) => a.toHit.total))
            : null,
        saves: ABILITY_KEYS.map((key) => ({
            key,
            label: abilityLabel(key),
            ability: key,
            proficient: isSaveProficient(key),
            bonus: checkBonus(scores[key], isSaveProficient(key), prof),
        })),
        skills,
        passives: {
            perception: passive('perception'),
            investigation: passive('investigation'),
            insight: passive('insight'),
        },
        magic: sheetMagic(ctx),
        hitDice: classes ? hitDiceLabel(classes) : null,
        ...(classes && {
            classTable: classTableLines(classes),
            classProgression: classes.flatMap((e) =>
                e.class ? [buildClassProgression(e.class, e)] : []
            ),
        }),
        pact: pactSlot(p),
        slots: slotLevels(p)
            .filter((s) => s.max > 0)
            .map((s) => ({ level: s.level, count: s.max, current: s.current })),
    };
};
