import type { SkillLedgerView } from './ledger';
import { skillLedger, type SkillRow } from './ledger';

import { ABILITY_KEYS, type AbilityKey } from '@/lib/constants/abilities';
import { getAbilityModifier } from '@/lib/utils/common/calculations';
import {
    type SystemSkill,
    VOCAB_SKILLS,
} from '@/lib/utils/rules/systems/skill-keys';

export interface SkillCard {
    ability: AbilityKey;
    mod: number;
    save: { bonus: number; proficient: boolean; fromClass: boolean };
    skills: SkillRow[];
}

export interface SkillCardsInput {
    view: Pick<SkillLedgerView, 'rows' | 'proficiency'> | null;
    scores: Record<AbilityKey, number>;
    /** hand-set skill levels, read only while there is no ledger view */
    manual?: unknown;
    /** `sheet.skills` of the campaign's system, read only while there is no ledger view */
    skills?: readonly SystemSkill[];
    saves: {
        manual?: Partial<Record<string, boolean>>;
        fromClass: readonly AbilityKey[];
    };
}

export function skillCards({
    view,
    scores,
    manual,
    skills = VOCAB_SKILLS,
    saves,
}: SkillCardsInput): SkillCard[] {
    const rows =
        view?.rows ??
        skillLedger({
            skills,
            scores,
            proficiency: 0,
            background: [],
            classPicked: [],
            racePicked: [],
            expertise: [],
            manual,
            halfProficiency: false,
        });

    return ABILITY_KEYS.map((ability) => {
        const mod = getAbilityModifier(scores[ability]);

        const fromClass = saves.fromClass.includes(ability);

        const proficient = fromClass || !!saves.manual?.[ability];

        return {
            ability,
            mod,
            save: {
                bonus: mod + (proficient ? (view?.proficiency ?? 0) : 0),
                proficient,
                fromClass,
            },
            skills: rows.filter((row) => row.ability === ability),
        };
    });
}
