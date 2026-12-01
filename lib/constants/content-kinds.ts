export const CONTENT_KINDS = [
    // <systems:generated>
    'units',
    'races',
    'classes',
    'feats',
    'backgrounds',
    'careers',
    'spells',
    'spell-groups',
    'main-skills',
    'skills',
    'artifacts',
    'artifact-sets',
    'tracks',
    // </systems:generated>
] as const;

export type ContentKind = (typeof CONTENT_KINDS)[number];

export const CORE_CONTENT_KINDS = [
    'units',
    'races',
    'feats',
    'spells',
    'spell-groups',
    'artifacts',
    'tracks',
] as const satisfies readonly ContentKind[];
