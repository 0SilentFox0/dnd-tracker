import { type Dispatch, type SetStateAction, useMemo } from 'react';

import type { CharacterFormHandlers } from '@/lib/utils/characters/form/bindings';
import { skillLevelOf } from '@/lib/utils/characters/skills';
import type { CharacterFormData } from '@/types/characters';

type Skills = CharacterFormData['skills'];

/** Edits of the saving throws and skill levels of a character form */
export function useSkillEdits(
    setFormData: Dispatch<SetStateAction<CharacterFormData>>
): CharacterFormHandlers {
    return useMemo(() => {
        const edit = (patch: (prev: Skills) => Partial<Skills>) =>
            setFormData((prev) => ({
                ...prev,
                skills: { ...prev.skills, ...patch(prev.skills) },
            }));

        return {
            toggleSavingThrow: (ability) =>
                edit(({ savingThrows }) => ({
                    savingThrows: {
                        ...savingThrows,
                        [ability]: !savingThrows[ability],
                    },
                })),
            toggleSkill: (skill) =>
                edit(({ skills }) => ({
                    skills: {
                        ...skills,
                        [skill]: skillLevelOf(skills[skill]) ? 0 : 1,
                    },
                })),
            setSkillLevel: (skill, level) =>
                edit(({ skills }) => ({
                    skills: { ...skills, [skill]: level },
                })),
        };
    }, [setFormData]);
}
