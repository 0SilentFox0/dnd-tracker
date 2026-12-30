export interface Range {
    min: number;
    max: number;
}

export interface SystemLimits {
    spellRank?: Range;
    dc?: Range;
    unitLevel?: Range;
    actionAmount?: { max: number };
}

export type LimitKind = keyof SystemLimits;
