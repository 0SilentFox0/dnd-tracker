/** Lists of a request without a limit of their own: far above what the app sends or stores, they stop only a flood. */
export const LIST_LIMITS = {
    /** Effects, conditions, tags or options of one rule */
    parts: 200,
    /** Ids of spells, skills, artifacts */
    refs: 2000,
    /** Dice and rolls of one battle action */
    rolls: 2000,
    /** Participants named in one battle action */
    targets: 1000,
    /** Blocks on one level of a rich text */
    docNodes: 10_000,
    /** Rows of one import that is not cut into chunks */
    importRows: 5000,
    /** Entries of a sheet, a row or a rules section kept as a record */
    keys: 1000,
} as const;
