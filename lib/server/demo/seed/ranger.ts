import type { NamedRow, SrdIdOf } from './lib';

import type { Picks } from '@/types/characters/picks';

const PREPARED = 15;

/** The spells the ranger prepares: the first of the class list */
export function rangerSpells(spells: readonly unknown[]): NamedRow[] {
    const picked = (
        spells as Array<NamedRow & { lists?: string[]; level?: number }>
    )
        .filter(
            (spell) =>
                spell.lists?.includes('Ranger') && (spell.level ?? 0) <= 5
        )
        .slice(0, PREPARED);

    if (picked.length !== PREPARED)
        throw new Error(
            `Expected ${PREPARED} prepared SRD Ranger spells; found ${picked.length}.`
        );

    return picked;
}

/** Every choice of a level 20 ranger, picked by the slots of the class */
export function rangerAtLevel20(
    spells: readonly NamedRow[],
    srdId: SrdIdOf
): Picks {
    const abilityScores = (feat: string, ...scores: string[]) => ({
        id: srdId('feats', feat),
        picks: { 'ability-score-increase': scores.map((id) => ({ id })) },
    });

    const asi = (...scores: string[]) =>
        abilityScores('Ability Score Improvement', ...scores);

    return {
        'prepared-spells': spells.map(({ name }) => ({
            id: srdId('spells', name),
        })),
        'fighting-style-2': [{ id: srdId('feats', 'Archery') }],
        'ability-score-improvement-4': [asi('dexterity', 'dexterity')],
        'hunters-prey-3': [{ id: 'colossus-slayer' }],
        'defensive-tactics-7': [{ id: 'multiattack-defense' }],
        'ability-score-improvement-8': [asi('dexterity', 'wisdom')],
        'ability-score-improvement-12': [asi('wisdom', 'wisdom')],
        'ability-score-improvement-16': [asi('wisdom', 'wisdom')],
        'epic-boon-19': [abilityScores('Boon of Fate', 'wisdom')],
        'weapon-mastery-1': [{ id: 'longbow' }, { id: 'shortsword' }],
        'deft-explorer-2': [{ id: 'perception' }],
        'expertise-9': [{ id: 'nature' }, { id: 'stealth' }],
    };
}
