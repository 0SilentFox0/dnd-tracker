import type { Picks } from '@/types/picks';

export interface ClassLevelUpPick {
    classId?: string;
    subclassId?: string;
    choices?: Picks;
}
