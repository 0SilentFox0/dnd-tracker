import type { AppearanceColour } from './colours';

import { rollDie } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';

export interface AppearanceProfile {
    /** base + dice d10 */
    age: { base: number; dice: number };
    /** base cm + dice d10 inches */
    heightCm: { base: number; dice: number };
    eyes: AppearanceColour[];
    hair: AppearanceColour[];
}

/** An adult of human-like build, for a system that keeps no looks per race */
export const DEFAULT_APPEARANCE: AppearanceProfile = {
    age: { base: 16, dice: 3 },
    heightCm: { base: 150, dice: 2 },
    eyes: [
        'blue',
        'grey',
        'green',
        'hazel',
        'amber',
        'light-brown',
        'brown',
        'dark-brown',
    ],
    hair: [
        'black',
        'dark-brown',
        'brown',
        'light-brown',
        'chestnut',
        'auburn',
        'red',
        'ginger',
        'copper',
        'ash-blond',
        'blond',
        'golden',
        'sandy',
        'grey',
        'white',
    ],
};

const CM_PER_INCH = 2.54;

const sumD10 = (dice: number, rng: Rng) => {
    let sum = 0;

    for (let i = 0; i < dice; i++) sum += rollDie(10, rng);

    return sum;
};

export function rollAppearance(
    a: AppearanceProfile,
    field: 'age' | 'height' | 'eyes' | 'hair',
    rng: Rng
): { roll: number; value: string } {
    if (field === 'age') {
        const roll = sumD10(a.age.dice, rng);

        return { roll, value: String(a.age.base + roll) };
    }

    if (field === 'height') {
        const roll = sumD10(a.heightCm.dice, rng);

        return {
            roll,
            value: String(a.heightCm.base + Math.round(roll * CM_PER_INCH)),
        };
    }

    const list = field === 'eyes' ? a.eyes : a.hair;

    const roll = rollDie(100, rng);

    return { roll, value: list[Math.floor(((roll - 1) * list.length) / 100)] };
}
