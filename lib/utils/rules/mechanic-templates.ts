import type { CustomMechanic } from '@/lib/utils/rules/custom-mechanics';

export interface MechanicTemplate {
    id: 'courageCheck' | 'blank';
    /** `name` is the translated name of the new mechanic */
    build(name: string): CustomMechanic;
}

/** Stub: filled with the two templates */
export const MECHANIC_TEMPLATES: readonly MechanicTemplate[] = [];
