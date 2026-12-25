import type { Unit } from '@/types/units';

export function getUnitImmunities(unit: Pick<Unit, 'immunities'>): string[] {
    return Array.isArray(unit.immunities) ? unit.immunities : [];
}
