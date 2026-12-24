export type QuizMode = 'quick' | 'advanced';
export type QuizRole = 'dm' | 'player';
export type QuizKind =
    | 'name'
    | 'tiles'
    | 'select'
    | 'abilities'
    | 'skills'
    /** draws its own numbered sections, no question frame around it */
    | 'board'
    | 'custom';

export interface QuizContext<V> {
    mode: QuizMode;
    role: QuizRole;
    values: V;
}

export interface QuizQuestion<V> {
    id: string;
    /** null: no hint at all */
    hintKey?: string | null;
    kind: QuizKind;
    advanced?: boolean;
    dmOnly?: boolean;
    /** opened from the "More options" dialog, not shown on the screen itself */
    extra?: boolean;
    half?: boolean;
    required?: boolean;
    isFilled?: (values: V) => boolean;
    visible?: (ctx: QuizContext<V>) => boolean;
}

export interface QuizStep<V> {
    id: string;
    questions: QuizQuestion<V>[];
}

export interface QuizDef<V> {
    steps: QuizStep<V>[];
}

export interface HeroFeature {
    id: string;
    title: string;
    text: string;
    source: 'race' | 'class' | 'background';
}

/** A score as the system of the hero shows it; `labelKey` is a full message key */
export interface PreviewScore {
    key: string;
    labelKey: string;
    value: number;
    mod?: number;
}

export interface HeroPreview {
    name: string;
    race: string;
    className: string;
    background: string;
    scores: PreviewScore[];
}
