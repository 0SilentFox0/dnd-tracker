import type { SpellRecognizer } from './index';

import { ABILITY_KEYS } from '@/lib/constants/abilities';
import { type SpellZone } from '@/lib/server/systems/kit/compendium';
import {
    durationRounds,
    spellRange,
} from '@/systems/d20/server/compendium/derive/mechanics';

const RADIUS_SPHERE = /\b(\d+)-foot-radius sphere\b/i;

const OBSCURED = /\bthe area is heavily obscured\b/i;

const DIFFICULT =
    /\b(?:the )?(?:affected )?area (?:is|becomes) difficult terrain\b/i;

const LEAVE_SAVE =
    /\bwhen a creature (?:attempts|tries) to leave the (?:spell's )?area,? it must make an? (\w+) saving throw\b[^.]*\.\s*on a failed save,? it is pulled back\b[^.]*\bcenter\b/i;

const CHOSEN_IGNORE = /\bcreatures of your choice\b[^.]*\bignore\b/i;

const HURTS_OR_SAVES =
    /\b(?:makes?|succeeds? on) an? (?:\w+ )?saving throw\b|\btakes?\b[^.]{0,60}\bdamage\b/i;

const MAX_ZONE_ROUNDS = 10;

export const terrainZoneSpell: SpellRecognizer = ({
    t,
    text,
    cast,
    damageTypes,
}) => {
    const radius = RADIUS_SPHERE.exec(text);

    const obscured = OBSCURED.test(text);

    const difficult = DIFFICULT.test(text);

    if (!radius || (!obscured && !difficult)) return null;

    const leave = LEAVE_SAVE.exec(text);

    // The zone below holds only terrain and the save for leaving
    if (
        damageTypes.length > 0 ||
        HURTS_OR_SAVES.test(leave ? text.replace(leave[0], '') : text)
    )
        return null;

    const abilityKey = ABILITY_KEYS.find((k) => k === leave?.[1].toLowerCase());

    const range = spellRange(cast.facts);

    const zone: SpellZone = {
        rounds: Math.min(MAX_ZONE_ROUNDS, durationRounds(cast.facts.duration)),
        terrain: [
            ...(difficult ? (['difficult'] as const) : []),
            ...(obscured ? (['obscured'] as const) : []),
        ],
        side: 'enemies',
        ...(abilityKey && {
            onExit: {
                save: { ability: abilityKey },
                effects: [],
                pull: 'centre' as const,
            },
        }),
    };

    return {
        native: {
            narrative: false,
            riders: [
                ...(CHOSEN_IGNORE.test(text)
                    ? [t('derived.spell.rider.chosenIgnore')]
                    : []),
                ...(durationRounds(cast.facts.duration) > MAX_ZONE_ROUNDS
                    ? [
                          t('derived.spell.rider.zoneCapped', {
                              rounds: MAX_ZONE_ROUNDS,
                          }),
                      ]
                    : []),
            ],
            fields: {
                targeting: {
                    kind: 'template',
                    shape: 'circle',
                    size: Math.min(120, Number(radius[1])),
                    side: 'enemy',
                    maxTargets: 20,
                    exact: true,
                    ...(range !== 'self' && { range }),
                    zone,
                },
                resolution: { kind: 'auto' },
                dice: 0,
                spellEffects: [],
            },
        },
    };
};

const WALL_CELL =
    /\b(?:wall|structure)\b[^.]{0,80}?\b(?:5 feet tall,? (?:and )?5 feet wide|(?:a|one) 5-foot cube)\b/i;

const SAVE_OR_DAMAGE = /\bsaving throw\b|\bdamage\b|\battack roll\b/i;

export const wallSpell: SpellRecognizer = ({
    t,
    text,
    cast,
    ability,
    damageTypes,
}) => {
    if (
        !WALL_CELL.test(text) ||
        ability ||
        damageTypes.length > 0 ||
        SAVE_OR_DAMAGE.test(text.replace(/\bhit points\b/gi, ''))
    )
        return null;

    const range = spellRange(cast.facts);

    const rounds = durationRounds(cast.facts.duration);

    return {
        native: {
            narrative: false,
            riders: [t('derived.spell.rider.wall')],
            fields: {
                targeting: {
                    kind: 'template',
                    shape: 'cube',
                    size: 5,
                    side: 'enemy',
                    maxTargets: 1,
                    ...(range !== 'self' && { range }),
                },
                resolution: { kind: 'auto' },
                dice: 0,
                spellEffects: [
                    {
                        kind: 'createTerrain',
                        terrain: 'wall',
                        shape: 'cell',
                        cells: 1,
                        rounds,
                    },
                ],
            },
        },
    };
};

const LINE_TERRAIN =
    /\b(?:ground|area|space)s? (?:in|along) a (?:straight )?line between you and (?:the|your|a) target (?:becomes?|turns? into) difficult terrain\b/i;

const LINE_TERRAIN_ROUNDS = 10;

export const lineTerrainEffect = (
    text: string,
    range: number | 'self'
): {
    kind: 'createTerrain';
    terrain: 'difficult';
    shape: 'line';
    cells: number;
    rounds: number;
} | null =>
    LINE_TERRAIN.test(text)
        ? {
              kind: 'createTerrain',
              terrain: 'difficult',
              shape: 'line',
              cells: Math.min(
                  20,
                  range === 'self' ? 6 : Math.max(1, Math.ceil(range / 5))
              ),
              rounds: LINE_TERRAIN_ROUNDS,
          }
        : null;
