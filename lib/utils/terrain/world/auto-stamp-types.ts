import type { Rgb } from './stamp-grade';

export type AutoStampKind = 'tree' | 'pine' | 'mount' | 'mount-desert';

export interface AutoStamp {
    kind: AutoStampKind;
    v: number;
    x: number;
    y: number;
    s: number;
    /** Catalog category of a painted auto stamp; absent for the procedural sprites. */
    cat?: string;
    /** Ground colour under a painted stamp (grading target). */
    tint?: Rgb;
    /** Grass or savanna ground: autumn-coloured variants are allowed. */
    autumn?: boolean;
    /** Carpet stamp: mirrored flag (also marks the carpet size rule, 1/sqrt(worldScale)). */
    f?: 0 | 1;
}
