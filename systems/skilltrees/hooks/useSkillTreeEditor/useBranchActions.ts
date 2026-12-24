import { skillName, toBranchInput } from './helpers';

import { useNotify } from '@/lib/hooks/common';
import { useCreateMainSkill } from '@/lib/hooks/skills';
import type { RawTree } from '@/systems/skilltrees/rules/tree';
import type { CellRef } from '@/systems/skilltrees/rules/progression';
import * as treeEdit from '@/systems/skilltrees/rules/progression';
import type { MainSkill } from '@/types/main-skills';
import type { Skill } from '@/types/skills';

interface Args {
    campaignId: string;
    skills: Skill[];
    mainSkills: MainSkill[];
    update: (fn: (raw: RawTree) => RawTree) => void;
}

export function useBranchActions({
    campaignId,
    skills,
    mainSkills,
    update,
}: Args) {
    const notify = useNotify();

    const createMainSkill = useCreateMainSkill(campaignId);

    return {
        setCell: (ref: CellRef, skillId: string | null) => {
            const skill = skillId ? skills.find((s) => s.id === skillId) : null;

            update((r) =>
                treeEdit.setCellSkill(
                    r,
                    ref,
                    skill
                        ? {
                              id: skill.id,
                              name: skillName(skill),
                              icon: skill.icon || null,
                          }
                        : null
                )
            );
        },
        addBranch: (mainSkillId: string) => {
            const m = mainSkills.find((x) => x.id === mainSkillId);

            if (m) update((r) => treeEdit.addBranch(r, toBranchInput(m)));
        },
        createBranch: async (input: {
            name: string;
            color: string;
            icon?: string | null;
        }): Promise<boolean> => {
            try {
                const created = await createMainSkill.mutateAsync({
                    name: input.name,
                    color: input.color,
                    ...(input.icon && { icon: input.icon }),
                });

                update((r) =>
                    treeEdit.addBranch(r, {
                        id: created.id,
                        name: created.name,
                        color: created.color,
                        icon: created.icon ?? null,
                    })
                );

                return true;
            } catch (error) {
                await notify((error as Error).message);

                return false;
            }
        },
        removeBranch: (branchId: string) =>
            update((r) => treeEdit.removeBranch(r, branchId)),
        moveBranch: (branchId: string, dir: -1 | 1) =>
            update((r) => treeEdit.moveBranch(r, branchId, dir)),
    };
}
