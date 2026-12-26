import type { GameClassData } from '@/types/classes';

export type ClassFormData = Omit<GameClassData, 'id'>;

export type {
    ClassProgression,
    ProgressionItem,
    ProgressionPick,
    ProgressionRow,
} from '@/types/classes';
