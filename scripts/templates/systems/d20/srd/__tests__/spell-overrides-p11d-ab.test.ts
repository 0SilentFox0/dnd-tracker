import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';
import { DIVINATION_TARGETED } from '../overrides/spells-utility';

import {
    SpellEffectSchema,
    SpellTargetingSchema,
} from '@/lib/utils/spells/model/schema';

const RECOUNT = join(
    __dirname,
    '../../../../../../docs/superpowers/research/2026-12-09-p11d-srd-spells-recount'
);

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 600);

const effectsOf = (slug: string) => get(slug)?.spellEffects ?? [];

const kinds = (slug: string) => effectsOf(slug).map((e) => e.kind);

const slugsOf = (group: 'A' | 'B') =>
    readFileSync(join(RECOUNT, `rows-${group}.tsv`), 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => l.split('\t')[2].replace('srd-2024_', ''));

const flagOf = (slug: string, flag: string) =>
    effectsOf(slug).find((e) => e.kind === 'flag' && e.flag === flag);

describe('p11d group A data', () => {
    it('overrides satisfy the effect and targeting schemas', () => {
        for (const slug of slugsOf('A')) {
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);

            if (get(slug)?.targeting)
                expect(
                    SpellTargetingSchema.safeParse(get(slug).targeting).success,
                    slug
                ).toBe(true);
        }
    });

    it('alter-self folds Change Appearance into the choice', () => {
        const [choice] = effectsOf('alter-self');

        expect(kinds('alter-self')).toEqual(['chooseOne']);
        expect(choice).toMatchObject({
            options: expect.arrayContaining([
                expect.objectContaining({ kind: 'note' }),
            ]),
        });
    });

    it.each([
        ['disguise-self', 1],
        ['seeming', 8],
        ['hallucinatory-terrain', 1],
        ['mirage-arcane', 10],
    ])('%s is a utility row with a sheet effect', (slug, amount) => {
        expect(get(slug).executionMode).toBe('utility');
        expect(effectsOf(slug)).toContainEqual(
            expect.objectContaining({
                kind: 'sheetEffect',
                duration: expect.objectContaining({ amount }),
            })
        );
    });

    it.each(['project-image', 'mislead'])(
        '%s summons a double and can move it',
        (slug) => {
            expect(kinds(slug)).not.toContain('mark');
            expect(kinds(slug)).not.toContain('note');
            expect(effectsOf(slug)).toContainEqual(
                expect.objectContaining({ kind: 'summonInline' })
            );
            expect(effectsOf(slug)).toContainEqual(
                expect.objectContaining({
                    kind: 'grantCast',
                    cast: expect.objectContaining({ moveSummonFeet: 60 }),
                })
            );
        }
    );

    it('project-image double has 1 HP and no attacks', () => {
        expect(effectsOf('project-image')).toContainEqual(
            expect.objectContaining({
                kind: 'summonInline',
                hp: 1,
                attacks: [],
            })
        );
    });

    it('mislead double is an object (hp null)', () => {
        expect(effectsOf('mislead')).toContainEqual(
            expect.objectContaining({ kind: 'summonInline', hp: null })
        );
    });

    it.each(['nondetection', 'sequester', 'mind-blank'])(
        '%s is immune to targeted divination',
        (slug) => {
            expect(flagOf(slug, 'spellImmunity')).toMatchObject({
                spellIds: DIVINATION_TARGETED,
            });
        }
    );

    it('nondetection lasts 8 hours', () => {
        expect(flagOf('nondetection', 'spellImmunity')).toMatchObject({
            duration: { rounds: 4800 },
        });
    });

    it('mind-blank blocks charm effects and charmed', () => {
        expect(flagOf('mind-blank', 'conditionImmunity')).toMatchObject({
            conditions: ['charmed', 'charm'],
        });
    });

    it('sequester keeps no mark or note', () => {
        expect(kinds('sequester')).not.toContain('mark');
        expect(kinds('sequester')).not.toContain('note');
    });

    it('planar-binding charms celestials, elementals, fey and fiends', () => {
        expect(get('planar-binding').targeting).toMatchObject({
            kind: 'enemy',
            range: 60,
            filter: {
                creatureTypes: ['celestial', 'elemental', 'fey', 'fiend'],
            },
        });
        expect(get('planar-binding').resolution).toMatchObject({
            kind: 'save',
            ability: 'charisma',
        });
        expect(kinds('planar-binding')).toEqual(['charm']);
    });

    it('modify-memory incapacitates, breaks on damage and ends when targeted', () => {
        const fx = effectsOf('modify-memory');

        expect(fx).toContainEqual(
            expect.objectContaining({
                kind: 'applyCondition',
                condition: 'charmed',
                breakOnDamage: true,
            })
        );
        expect(fx).toContainEqual(
            expect.objectContaining({
                kind: 'applyCondition',
                condition: 'incapacitated',
                linkedToCondition: 'charmed',
            })
        );

        expect(fx).toContainEqual(
            expect.objectContaining({
                kind: 'grantAbility',
                ability: expect.objectContaining({
                    trigger: expect.objectContaining({
                        event: 'spellCast',
                        role: 'target',
                    }),
                }),
            })
        );
        expect(get('modify-memory').resolution).toMatchObject({
            saveModeIf: [{ if: { type: 'actorIsEnemy' }, mode: 'advantage' }],
        });
    });

    it('enthrall is narrative: no battle effect', () => {
        expect(get('enthrall').executionMode).toBe('utility');
        expect(effectsOf('enthrall')).toEqual([]);
    });

    it('thaumaturgy offers Intimidation advantage', () => {
        const [choice] = effectsOf('thaumaturgy');

        expect(get('thaumaturgy').executionMode).toBe('utility');
        expect(choice).toMatchObject({
            kind: 'chooseOne',
            options: expect.arrayContaining([
                expect.objectContaining({
                    flag: 'checkAdvantage',
                    skills: ['intimidation'],
                }),
            ]),
        });
    });

    it('speak-with-plants is a 30 ft difficult-terrain emanation', () => {
        expect(get('speak-with-plants').targeting).toMatchObject({
            kind: 'template',
            shape: 'emanation',
            size: 30,
            zone: { rounds: 100, terrain: ['difficult'] },
        });
    });

    it.each(['illusory-script', 'sending', 'telepathic-bond'])(
        '%s stays narrative',
        (slug) => {
            expect(kinds(slug).every((k) => k === 'mark' || k === 'note')).toBe(
                true
            );
        }
    );

    it.each(['arcanists-magic-aura', 'magic-jar'])(
        '%s is not mark+note only',
        (slug) => {
            const k = kinds(slug);

            expect(
                k.length === 0 || k.some((x) => x !== 'mark' && x !== 'note')
            ).toBe(true);
        }
    );

    it.each([
        ['minor-illusion', 5, 30],
        ['silent-image', 15, 60],
        ['major-image', 20, 120],
    ])('%s is a cube illusion zone', (slug, size, range) => {
        expect(get(slug).targeting).toMatchObject({
            kind: 'template',
            shape: 'cube',
            size,
            range,
            zone: expect.objectContaining({ label: expect.any(String) }),
        });
    });

    it('minor-illusion blocks sight; the images move on an action', () => {
        expect(get('minor-illusion').targeting).toMatchObject({
            zone: { terrain: ['blocksSight'], rounds: 10 },
        });
        expect(get('silent-image').targeting).toMatchObject({
            zone: { move: { feet: 60, by: 'action' }, rounds: 100 },
        });
        expect(get('major-image').targeting).toMatchObject({
            zone: { move: { feet: 120, by: 'action' } },
        });
    });

    it('programmed-illusion is a hidden zone with an onEnter note', () => {
        expect(get('programmed-illusion').targeting).toMatchObject({
            zone: {
                hidden: true,
                onEnter: {
                    effects: [expect.objectContaining({ kind: 'note' })],
                },
            },
        });
    });

    it('dream is a utility cast: no-rest sheet flag plus askDm at any range', () => {
        expect(get('dream')).toMatchObject({
            executionMode: 'utility',
            targeting: { range: 600 },
        });
        expect(kinds('dream')).toEqual(['sheetEffect', 'askDm', 'note']);
        expect(effectsOf('dream')[0]).toMatchObject({
            duration: { amount: 1, unit: 'day' },
            modifiers: [{ kind: 'flag', flag: 'noRestBenefit' }],
        });
    });

    it('magic-jar incapacitates the caster and grants Possess', () => {
        expect(effectsOf('magic-jar')).toContainEqual(
            expect.objectContaining({
                kind: 'applyCondition',
                condition: 'incapacitated',
            })
        );
        expect(effectsOf('magic-jar')).toContainEqual(
            expect.objectContaining({ kind: 'grantCast', label: 'Possess' })
        );
    });

    it('antipathysympathy frightens through an anchored zone, not the target', () => {
        expect(kinds('antipathysympathy')).toEqual(['anchoredZone']);
        expect(effectsOf('antipathysympathy')[0]).toMatchObject({
            radiusFeet: 60,
            onEnter: {
                save: { ability: 'wisdom' },
                effects: [
                    expect.objectContaining({
                        kind: 'applyCondition',
                        condition: 'frightened',
                    }),
                ],
            },
        });
    });

    it.each(['dominate-person', 'dominate-beast', 'dominate-monster'])(
        '%s charms with a damage-triggered saveEnds and the fighting target saves with advantage',
        (slug) => {
            const fx = effectsOf(slug);

            expect(fx).toContainEqual(
                expect.objectContaining({
                    kind: 'applyCondition',
                    condition: 'charmed',
                    saveEnds: { ability: 'wisdom', when: 'trigger' },
                })
            );
            expect(fx).toContainEqual(
                expect.objectContaining({
                    kind: 'charm',
                    affectsHeroes: true,
                })
            );
            expect(get(slug).resolution).toMatchObject({
                saveModeIf: [
                    { if: { type: 'actorIsEnemy' }, mode: 'advantage' },
                ],
            });
        }
    );

    it.each(['suggestion', 'mass-suggestion'])(
        '%s breaks on damage from the caster side',
        (slug) => {
            expect(effectsOf(slug)).toContainEqual(
                expect.objectContaining({
                    kind: 'applyCondition',
                    condition: 'charmed',
                    breakOnDamage: true,
                    breakOnDamageFrom: 'sourceSide',
                })
            );
        }
    );

    it('phantasmal-force hits one enemy and deals no damage on the cast', () => {
        expect(get('phantasmal-force').targeting).toEqual({
            kind: 'enemy',
            range: 60,
        });
        expect(kinds('phantasmal-force')).not.toContain('dealDamage');
        expect(get('phantasmal-force').dice).toBe(0);
    });

    it('irresistible-dance roots the dancer and exposes it', () => {
        const fx = effectsOf('irresistible-dance');

        expect(fx).toContainEqual(
            expect.objectContaining({
                kind: 'modifyStat',
                stat: 'speed',
                percent: -100,
            })
        );
        for (const flag of [
            'disadvantage',
            'saveDisadvantage',
            'advantageForAttackers',
        ])
            expect(flagOf('irresistible-dance', flag), flag).toBeDefined();
    });

    it('hypnotic-pattern ends when an ally helps', () => {
        expect(effectsOf('hypnotic-pattern')).toContainEqual(
            expect.objectContaining({
                condition: 'charmed',
                endsOn: ['allyHelp'],
            })
        );
    });
});

describe('p11d group B data', () => {
    it('no group B row is a mark+note-only narrative', () => {
        const offenders = slugsOf('B').filter((slug) => {
            const k = kinds(slug);

            return (
                k.length > 0 &&
                k.every((x) => x === 'mark' || x === 'note') &&
                !('zone' in (get(slug).targeting ?? {}))
            );
        });

        expect(offenders).toEqual([]);
    });

    it('overrides satisfy the effect and targeting schemas', () => {
        for (const slug of slugsOf('B')) {
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);

            if (get(slug)?.targeting)
                expect(
                    SpellTargetingSchema.safeParse(get(slug).targeting).success,
                    slug
                ).toBe(true);
        }
    });

    it.each([
        'creation',
        'fabricate',
        'magnificent-mansion',
        'rope-trick',
        'secret-chest',
        'guards-and-wards',
        'create-food-and-water',
        'elementalism',
        'mending',
        'arcane-lock',
        'knock',
        'contingency',
        'passwall',
        'stone-shape',
        'create-or-destroy-water',
        'move-earth',
    ])('%s is a utility row', (slug) => {
        expect(get(slug).executionMode).toBe('utility');
    });

    it('guards-and-wards has a 24 hour sheet and asks the DM', () => {
        expect(effectsOf('guards-and-wards')).toEqual([
            expect.objectContaining({
                kind: 'sheetEffect',
                duration: { amount: 24, unit: 'hour' },
            }),
            { kind: 'askDm' },
        ]);
    });

    it('move-earth carves no instant cells', () => {
        expect(kinds('move-earth')).not.toContain('createTerrain');
    });

    it('alarm zone alerts enemies only', () => {
        expect(get('alarm').targeting).toMatchObject({
            zone: { side: 'enemies', hidden: true },
        });
    });

    it('dancing-lights is a dim 10 ft zone moved by bonus action', () => {
        expect(get('dancing-lights').targeting).toMatchObject({
            kind: 'template',
            shape: 'circle',
            size: 10,
            range: 120,
            zone: { light: 'dim', move: { feet: 60, by: 'bonusAction' } },
        });
    });

    it('divine-word hits an area of enemies and banishes the four planar types', () => {
        expect(get('divine-word').targeting).toMatchObject({
            kind: 'area',
            side: 'enemy',
            range: 30,
        });
        expect(effectsOf('divine-word')).toContainEqual(
            expect.objectContaining({
                kind: 'when',
                if: {
                    type: 'targetCreatureType',
                    types: ['celestial', 'elemental', 'fey', 'fiend'],
                },
                then: [
                    expect.objectContaining({
                        kind: 'leaveMap',
                        mode: 'banish',
                        duration: { rounds: 14400 },
                    }),
                ],
            })
        );
    });

    it('jump has no 2014 note', () => {
        expect(kinds('jump')).not.toContain('note');
    });

    it('reverse-gravity hovers the target and drops it when the spell ends', () => {
        const fx = effectsOf('reverse-gravity');

        expect(fx).toContainEqual(
            expect.objectContaining({ kind: 'inputDice' })
        );
        expect(fx).toContainEqual(
            expect.objectContaining({
                kind: 'applyCondition',
                condition: 'immobilized',
            })
        );
        expect(JSON.stringify(fx)).not.toContain('restrained');
        expect(fx).toContainEqual(
            expect.objectContaining({
                kind: 'grantAbility',
                ability: expect.objectContaining({
                    trigger: { event: 'effectExpired' },
                    effects: [expect.objectContaining({ kind: 'dealDamage' })],
                }),
            })
        );
    });

    it('feather-fall grants noFallDamage for ten rounds (11d-2 FALL-1)', () => {
        expect(get('feather-fall').executionMode).toBeUndefined();
        expect(effectsOf('feather-fall')).toEqual([
            expect.objectContaining({
                kind: 'flag',
                flag: 'noFallDamage',
                duration: { rounds: 10 },
            }),
        ]);
    });

    it('forbiddance burns six creature types on entry and turn end', () => {
        const targeting = get('forbiddance').targeting;

        const zone =
            targeting && 'zone' in targeting ? targeting.zone : undefined;

        expect(zone?.onEnter?.who?.tags).toHaveLength(6);
        expect(zone?.onTurnEnd?.who?.tags).toEqual(zone?.onEnter?.who?.tags);
        expect(get('forbiddance').targeting).toMatchObject({
            shape: 'cube',
            size: 200,
            zone: { rounds: 14400 },
        });
    });

    it('prismatic-wall is a sight-blocking enemy wall with a Dex-half fire layer', () => {
        expect(get('prismatic-wall').targeting).toMatchObject({
            kind: 'template',
            shape: 'line',
            size: 90,
            zone: {
                terrain: ['blocksSight'],
                side: 'enemies',
                onEnter: {
                    save: { ability: 'dexterity' },
                    saveHalf: true,
                    effects: [
                        expect.objectContaining({
                            amount: '12d6',
                            damageType: 'fire',
                        }),
                    ],
                },
            },
        });
    });

    it('wind-wall only blocks missiles', () => {
        expect(kinds('wind-wall')).toEqual(['dealDamage']);
        expect(get('wind-wall').targeting).toMatchObject({
            zone: { blocksMissiles: { groups: ['ammunition', 'thrown'] } },
        });
        expect(JSON.stringify(get('wind-wall'))).not.toContain('blocksFire');
    });

    it('tsunami halves its wave damage on a save', () => {
        expect(get('tsunami').targeting).toMatchObject({
            zone: { onEnter: { saveHalf: true } },
        });
    });
});
