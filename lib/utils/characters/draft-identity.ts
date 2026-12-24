import type { DraftInput } from '@/types/characters';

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
    goals: ((row.goals as DraftInput['goals'] | null) ?? []).map(
        ({ text, kind }) => ({ text, kind })
    ),
});
