import type { Picks } from '@/types/choices';

export interface ClassLevelUpPick {
    classId?: string;
    subclassId?: string;
    choices?: Picks;
}
