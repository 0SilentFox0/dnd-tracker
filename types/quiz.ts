import type { AbilityKey } from '@/lib/constants/abilities';

export type QuizMode = 'quick' | 'advanced';
export type QuizRole = 'dm' | 'player';
export type QuizKind =
    | 'name'
    | 'tiles'
    | 'select'
    | 'abilities'
    | 'skills'
    | 'choices'
    | 'custom';

export interface QuizContext<V> {
    mode: QuizMode;
    role: QuizRole;
    values: V;
}

export interface QuizQuestion<V> {
    id: string;
    titleKey: string;
    hintKey?: string;
    kind: QuizKind;
    screen?: string;
    advanced?: boolean;
    dmOnly?: boolean;
    required?: boolean;
    isFilled?: (values: V) => boolean;
    visible?: (ctx: QuizContext<V>) => boolean;
}

export interface QuizScreen<V> {
    id: string;
    questions: QuizQuestion<V>[];
}

export interface QuizStep<V> {
    id: string;
    titleKey: string;
    questions: QuizQuestion<V>[];
}

export interface QuizDef<V> {
    steps: QuizStep<V>[];
}

export interface HeroPreview {
    name: string;
    race: string;
    className: string;
    background: string;
    scores: { key: AbilityKey; value: number; mod: number }[];
}
