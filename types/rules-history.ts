export type RuleChange = { section: string; item: string } & (
    | { kind: 'toggle'; before: boolean; after: boolean }
    | { kind: 'number'; before: number; after: number }
    | { kind: 'list'; added: string[]; removed: string[]; edited: string[] }
    | { kind: 'other' }
);
