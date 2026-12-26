import type { Unit } from '@/types/content/units';

export function getUnitImmunities(unit: Pick<Unit, 'immunities'>): string[] {
    return Array.isArray(unit.immunities) ? unit.immunities : [];
}
