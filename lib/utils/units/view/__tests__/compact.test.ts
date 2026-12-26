import { describe, expect, it } from 'vitest';

import { groupUnitsByRace } from '@/lib/utils/units/group-units';
import { unitCompact } from '@/lib/utils/units/view/compact';
import type { Unit } from '@/types/content/units';

const RACES = [
    { id: 'elf', name: 'Elves', color: null, icon: null },
    { id: 'orc', name: 'Orcs', color: '#f00', icon: 'orc.webp' },
];

const unit = (name: string, over: Partial<Unit>) =>
    ({
        id: name,
        name,
        level: 1,
        avatar: null,
        raceId: null,
        armorClass: 12,
        ...over,
    }) as Unit;

const UNITS = [
    unit('Archer', { raceId: 'elf', avatar: 'a.webp' }),
    unit('Druid', { raceId: 'elf', level: 4 }),
    unit('Grunt', { raceId: 'orc' }),
    unit('Wolf', { statblock: { creatureType: 'Beast ' } }),
    unit('Bear', { level: 3, statblock: { creatureType: 'beast' } }),
    unit('Ghost', {
        raceId: 'deleted',
        statblock: { creatureType: 'undead' },
    }),
    unit('Thing', { statblock: {} }),
    unit('Blank', { statblock: { creatureType: ' ' } }),
];

describe('compact unit rows', () => {
    it('fall into the same picker groups as full units', () => {
        const summary = <T extends { tiers: { units: { id: string }[] }[] }>(
            groups: T[]
        ) =>
            groups.map((group) => ({
                ...group,
                tiers: group.tiers.map((tier) => ({
                    ...tier,
                    units: tier.units.map(({ id }) => id),
                })),
            }));

        const full = summary(groupUnitsByRace(UNITS, RACES));

        expect(
            summary(groupUnitsByRace(UNITS.map(unitCompact), RACES))
        ).toEqual(full);
        expect(full.map((group) => group.key)).toEqual([
            'elf',
            'orc',
            'type:beast',
            'type:undead',
            'none',
        ]);
    });
});
