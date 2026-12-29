export type CastingTime =
    | { cost: 'action' | 'bonusAction' | 'reaction' }
    | { unit: 'minutes' | 'hours'; n: number }
    | null;

const COSTS = {
    action: 'action',
    bonusaction: 'bonusAction',
    reaction: 'reaction',
} as const;

/** The known spellings of a casting time; null for free text */
export function parseCastingTime(text: string): CastingTime {
    const match = /^(\d+)?\s*(bonus ?action|action|reaction|minutes?|hours?)$/i
        .exec(text.trim());

    if (!match) return null;

    const n = Number(match[1] ?? 1);

    const word = match[2].toLowerCase().replace(' ', '');

    if (word.startsWith('minute')) return { unit: 'minutes', n };

    if (word.startsWith('hour')) return { unit: 'hours', n };

    return n === 1 ? { cost: COSTS[word as keyof typeof COSTS] } : null;
}
