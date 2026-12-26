import type { SpellRow } from '../lib/types';

/** What a row's text says and the engine does not play: the row tells the player */
const HAND_NOTES: Record<string, string> = {
    'srd-2024_control-water':
        'The flood, parting and whirlpool effects, with their saves and damage, are played by hand.',
    'srd-2024_flesh-to-stone':
        'The Speed of 0 after a successful first save is applied by hand.',
    'srd-2024_heat-metal':
        'Dropping the object, and the Disadvantage of a creature that keeps holding it, are played by hand.',
    'srd-2024_prismatic-spray':
        'The Special result (two rays) is rolled by hand.',
    'srd-2024_prismatic-wall':
        'Only the fire of the first layer is played on entry; the other layers, their conditions and their removal are played by hand.',
};

export function withHandNote(row: SpellRow): SpellRow {
    const text = HAND_NOTES[row.slug];

    return text
        ? {
              ...row,
              spellEffects: [...row.spellEffects, { kind: 'note', text }],
          }
        : row;
}
