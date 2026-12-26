/** What the core reads of the classes of a hero; the rest of a row or an entry belongs to the system */

/** A named table of whoever owns the abilities being edited */
export interface OwnerColumn {
    key: string;
    label: string;
    pool?: object;
}

export interface HeroClassRow {
    id: string;
    name: string;
    icon: string | null;
    color: string | null;
}

// alias: an interface is not assignable to a JSON column
export type StoredClassEntry = {
    classId: string;
    level: number;
};

export interface HeroClassEntry extends StoredClassEntry {
    class: HeroClassRow | null;
}

/** Classes of a campaign whose system levels a hero by class */
export interface HeroClassMode {
    enabled: boolean;
    classes: HeroClassRow[];
    byId: Record<string, HeroClassRow>;
    pending: boolean;
    entriesOf(stored: readonly StoredClassEntry[]): HeroClassEntry[];
}
