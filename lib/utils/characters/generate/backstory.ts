import { BACKSTORY_EN } from './backstory.en';
import { BACKSTORY_UK } from './backstory.uk';

import { GoalKind } from '@/lib/constants/characters';
import type { HeroKind } from '@/lib/constants/characters/hero-kinds';
import type { Locale } from '@/lib/i18n/config';
import { pick } from '@/lib/utils/common/rng';

const TABLES = { uk: BACKSTORY_UK, en: BACKSTORY_EN };

export function generateBackstory(
    input: { name: string; raceName: string; archetype: HeroKind },
    rng: () => number,
    locale: Locale = 'uk'
): { background: string; goals: Array<{ text: string; kind: GoalKind }> } {
    const table = TABLES[locale];

    const origin = pick(
        rng,
        table.origin
    )({ name: input.name, place: table.place(input.raceName) });

    const turn = pick(rng, table.turn[input.archetype]);

    const drive = pick(rng, table.drive);

    return {
        background: [origin, turn, drive].join(' '),
        goals: [
            { kind: GoalKind.MAIN, text: pick(rng, table.mainGoals) },
            { kind: GoalKind.PERSONAL, text: pick(rng, table.personalGoals) },
        ],
    };
}
