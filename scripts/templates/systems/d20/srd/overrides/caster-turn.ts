import type { SpellRow } from '../lib/types';

import type { SpellEffect } from '@/lib/utils/spells/model/schema';

type Ends = 'casterTurnStart' | 'casterTurnEnd';

/** Rows whose text ends an effect on another creature by the caster's next turn, not by the bearer's */
export const CASTER_TURN_ENDS: Record<string, Ends> = {
    ...at('casterTurnEnd', [
        'chill-touch',
        'color-spray',
        'guiding-bolt',
        'ray-of-sickness',
        'starry-wisp',
        'telekinesis',
        'chain-devil_conjure-infernal-chain',
        'cloaker_moan',
        'dust-mephit_blinding-breath',
        'gibbering-mouther_blinding-spittle',
        'kraken_toxic-ink',
        'mummy_dreadful-glare',
        'mummy-lord_dreadful-glare',
        'steam-mephit_steam-breath',
        'vrock_stunning-screech',
    ]),
    ...at('casterTurnStart', [
        'conjure-fey',
        'heat-metal',
        'power-word-stun',
        'ray-of-frost',
        'sunbeam',
        'ghost_horrific-visage',
        'guardian-naga_poisonous-spittle',
        'lion_roar',
        'otyugh_tentacle-slam',
        'pirate_enthralling-panache',
        'pirate-captain_captains-charm',
        'rakshasa_baleful-command',
        'sphinx-of-lore_mind-rending-roar',
        'swarm-of-ravens_cacophony',
    ]),
};

function at(ends: Ends, slugs: string[]): Record<string, Ends> {
    return Object.fromEntries(slugs.map((s) => [`srd-2024_${s}`, ends]));
}

const TIMED = new Set(['applyCondition', 'flag', 'modifyStat', 'emitLight']);

// a duration of 1-2 rounds is how the rows wrote "until the next turn"; longer ones are the spell's own
function clocked(value: unknown, ends: Ends): unknown {
    if (Array.isArray(value)) return value.map((v) => clocked(v, ends));

    if (!value || typeof value !== 'object') return value;

    const effect = Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, clocked(v, ends)])
    ) as Partial<SpellEffect> & { duration?: { rounds: unknown } };

    const rounds = effect.duration?.rounds;

    return TIMED.has(effect.kind ?? '') && (rounds === 1 || rounds === 2)
        ? { ...effect, duration: { rounds: 1, ends } }
        : effect;
}

export function withCasterTurn(row: SpellRow): SpellRow {
    // the build drops apostrophes from slugs after this step
    const ends = CASTER_TURN_ENDS[row.slug.replace(/['’]/g, '')];

    return ends
        ? {
              ...row,
              spellEffects: clocked(
                  row.spellEffects,
                  ends
              ) as SpellRow['spellEffects'],
          }
        : row;
}
