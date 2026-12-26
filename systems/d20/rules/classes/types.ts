import type { ChoiceKind } from '@/systems/d20/types/choices';
import type { GameClassData } from '@/systems/d20/types/classes';

export type ClassFormData = Omit<GameClassData, 'id'>;

/** The class path of a hero sheet: read by the d20 sheet and by skill trees */
export interface ProgressionItem {
    key: string;
    name: string;
    summary: string;
    description?: string;
    icon?: string | null;
}

export interface ProgressionPick {
    key: string;
    kind: ChoiceKind | 'subclass';
    label: string;
    required: number;
    done: number | null;
    status: 'open' | 'done' | 'locked' | 'template';
    chosen?: string[];
}

export interface ProgressionRow {
    level: number;
    state: 'reached' | 'current' | 'next' | 'future' | 'template';
    base: ProgressionItem[];
    bySubclass: Record<string, ProgressionItem[]>;
    picks: ProgressionPick[];
}

export interface ClassProgression {
    classId: string;
    className: string;
    icon: string | null;
    color: string | null;
    subclasses: {
        id: string;
        name: string;
        icon: string | null;
        chosen: boolean;
    }[];
    subclassLevel: number | null;
    rows: ProgressionRow[];
}

declare module '@/types/characters/sheet' {
    interface CharacterSheet {
        classProgression?: ClassProgression[];
    }
}
