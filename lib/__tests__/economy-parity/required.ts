// What a system must have exercised for its record to mean anything
import type { Counts } from './coverage';

const ECONOMY = [
    'mainSpent',
    'bonusSpent',
    'reactionSpent',
    'extraGranted',
    'extraSpent',
    'refused:action_used',
    'refused:action_rejected',
    'spent:attack',
    'spent:cast',
    'spent:action',
    'spent:bonusAction',
    'spent:zone',
    'lostAction',
    'slow',
    'restricted',
    'extraTurn',
    'strikeBack',
    'ownActionEnded',
    'forced',
    'ok:attack',
    'ok:cast',
    'ok:action',
    'ok:bonusAction',
    'ok:move',
    'ok:zone',
    'ok:checks',
];

const D20 = [
    ...ECONOMY,
    'refused:ability_limit',
    'ok:core',
    'spent:core',
    'ok:readied',
    'ok:legendary',
    'ok:sensor',
    'spent:sensor',
    'ok:gear',
    'spent:gear',
    'ok:window-reaction',
];

const WFRP_OPERATIONS = [
    'aim',
    'defensive',
    'disengage',
    'grapple',
    'movement',
    'talent-action',
    'channel',
    'dispel',
    'sustain-zone',
    'intimidate',
];

export const REQUIRED: Record<string, string[]> = {
    dnd5e: D20,
    // the preset has the basic actions switched off
    homm: D20.filter((key) => !/core|readied/.test(key)),
    wfrp: [
        ...ECONOMY,
        ...WFRP_OPERATIONS.flatMap((op) => [`ok:${op}`, `spent:${op}`]),
    ],
    d6pool: ['mainSpent', 'refused:action_used', 'spent:attack', 'ok:attack'],
};

export const missingIn = (totals: Record<string, Counts>): string[] =>
    Object.entries(totals).flatMap(([system, counts]) =>
        REQUIRED[system]
            .filter((key) => !counts[key])
            .map((key) => `${system}: ${key}`)
    );

export function printCounts(totals: Record<string, Counts>): void {
    const rows = Object.entries(totals).map(([system, counts]) => {
        const shown = Object.entries(counts)
            .filter(([key]) => !key.startsWith('refusedText:'))
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, n]) => `${key}=${n}`);

        const texts = Object.keys(counts).filter((key) =>
            key.startsWith('refusedText:')
        ).length;

        return `${system} (${texts} refusal texts): ${shown.join(' ')}`;
    });

    console.info(rows.join('\n'));
}
