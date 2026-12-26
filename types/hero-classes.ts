/** What the core reads of the classes of a hero; the rest of a row or an entry belongs to the system */

/** A named table of whoever owns the abilities being edited */
export interface OwnerColumn {
    key: string;
    label: string;
    pool?: object;
}
