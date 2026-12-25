/** Columns no query returns unless its `select` names them. Hero notes are read through lib/server/characters/private-notes.ts. */
export const PRIVATE_COLUMNS = {
    character: { notes: true, notesAuthorId: true },
} as const;
