import { GoalAuthor, GoalKind } from '@/lib/constants/characters';
import type { DraftInput } from '@/types/characters';
import type { CharacterGoal } from '@/types/characters/state';

/** What every system keeps of a draft whatever its rules are */
export const draftIdentity = (row: {
    name: string;
    alignment?: string | null;
    background?: string | null;
    avatar?: string | null;
    goals?: unknown;
}): Pick<
    DraftInput,
    'name' | 'alignment' | 'background' | 'avatar' | 'goals'
> => ({
    name: row.name,
    alignment: row.alignment ?? undefined,
    background: row.background ?? undefined,
    avatar: row.avatar ?? undefined,
    // DM goals stay on the row by themselves; a goal of the sheet has no kind
    goals: ((row.goals as CharacterGoal[] | null) ?? [])
        .filter((g) => g.author !== GoalAuthor.DM)
        .map((g) => ({ text: g.text, kind: g.kind ?? GoalKind.PERSONAL })),
});
