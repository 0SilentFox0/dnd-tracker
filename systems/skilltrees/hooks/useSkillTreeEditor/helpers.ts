import { stableStringify } from '@/lib/utils/common/records/stable-stringify';
import type { CellRef } from '@/systems/skilltrees/rules/progression';
import * as treeEdit from '@/systems/skilltrees/rules/progression';
import type {
    normalizeTree,
    RawTree,
    validateTree,
} from '@/systems/skilltrees/rules/tree';
import { RACIAL_BRANCH_ID } from '@/systems/skilltrees/rules/tree';
import type { MainSkill, Skill } from '@/systems/skilltrees/types';

export interface BranchSource {
    id: string;
    name: string;
    color: string;
    icon?: string | null;
    spellGroupId?: string | null;
}

export const toBranchInput = (m: BranchSource) => ({
    id: m.id,
    name: m.name,
    color: m.color,
    icon: m.icon ?? null,
    spellGroupId: m.spellGroupId ?? null,
});

export const skillName = (s: Skill) => s.name || s.id;

export function startingBranches(
    availableSkills: string[] | undefined,
    mainSkills: BranchSource[]
) {
    return (availableSkills ?? [])
        .map((id) => mainSkills.find((m) => m.id === id))
        .filter((m): m is BranchSource => !!m)
        .map(toBranchInput);
}

export function isDraftDirty(args: {
    raw: RawTree;
    draftActive: boolean;
    baseline: string | null;
}) {
    const { raw, draftActive, baseline } = args;

    return draftActive
        ? stableStringify(raw) !== baseline
        : baseline === null &&
              raw.mainSkills.some((b) => b.id !== RACIAL_BRANCH_ID);
}

export function buildEditorView(args: {
    raw: RawTree | null;
    tree: ReturnType<typeof normalizeTree> | null;
    errors: ReturnType<typeof validateTree>;
    skills: Skill[];
    mainSkills: MainSkill[];
}) {
    const { raw, tree, errors, skills, mainSkills } = args;

    return {
        raw,
        tree,
        errors,
        locations: raw
            ? treeEdit.skillLocations(raw)
            : new Map<string, CellRef[]>(),
        librarySkills: skills.map((s) => ({
            id: s.id,
            name: skillName(s),
            icon: s.icon || null,
            mainSkillId: s.mainSkillId ?? null,
            summary: s.abilitySummary ?? [],
        })),
        availableBranches: mainSkills
            .filter((m) => !tree?.branches.some((b) => b.id === m.id))
            .map((m) => ({
                id: m.id,
                name: m.name,
                color: m.color,
                icon: m.icon ?? null,
            })),
    };
}
