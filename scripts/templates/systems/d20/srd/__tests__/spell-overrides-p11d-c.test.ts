import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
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

const slugsOfC = readFileSync(join(RECOUNT, 'rows-C.tsv'), 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => l.split('\t')[2].replace('srd-2024_', ''))
    .filter((slug) => get(slug));

describe('p11d group C data', () => {
    it('overrides satisfy the effect and targeting schemas', () => {
        for (const slug of slugsOfC) {
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);

            if (get(slug).targeting)
                expect(
                    SpellTargetingSchema.safeParse(get(slug).targeting).success,
                    slug
                ).toBe(true);
        }
    });

    it('blink grants a 50% end-of-turn ethereal step', () => {
        expect(effectsOf('blink')).toEqual([
            expect.objectContaining({
                kind: 'grantAbility',
                target: 'self',
                ability: expect.objectContaining({
                    trigger: { event: 'turnEnd' },
                    limits: { chance: 50 },
                    effects: [
                        expect.objectContaining({
                            kind: 'leaveMap',
                            mode: 'ethereal',
                        }),
                    ],
                }),
            }),
        ]);
    });

    it('chill-touch deals its necrotic damage and blocks healing for a round', () => {
        expect(effectsOf('chill-touch')).toEqual([
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'necrotic',
            },
            expect.objectContaining({ kind: 'flag', flag: 'noHealing' }),
        ]);
    });

    it('goodberry feeds each ally one berry', () => {
        expect(get('goodberry').targeting).toMatchObject({
            kind: 'area',
            side: 'ally',
        });
        expect(effectsOf('goodberry')).toEqual([
            expect.objectContaining({
                kind: 'grantCast',
                target: 'eventTarget',
                uses: 1,
            }),
        ]);
    });

    it.each(['phantom-steed', 'planar-ally', 'reincarnate'])(
        '%s is a utility row',
        (slug) => {
            expect(get(slug).executionMode).toBe('utility');
        }
    );

    it('resilient-sphere slows, shields and bars spells on a Large-or-smaller target', () => {
        expect(get('resilient-sphere').targeting).toMatchObject({
            filter: { sizes: { max: 'large' } },
        });

        const e = effectsOf('resilient-sphere');

        expect(e).toContainEqual(
            expect.objectContaining({ kind: 'modifyStat', stat: 'speed' })
        );
        expect(e).toContainEqual(
            expect.objectContaining({
                flag: 'resistance',
                damageType: 'all',
                percent: 100,
            })
        );
        expect(e).toContainEqual(
            expect.objectContaining({ flag: 'spellImmunity' })
        );
    });

    it('shillelagh picks force or the weapon type', () => {
        const [choice] = effectsOf('shillelagh');

        const options = choice.kind === 'chooseOne' ? choice.options : [];

        expect(options).toHaveLength(2);
        expect(
            options.map((o) => ('damageType' in o ? o.damageType : undefined))
        ).toEqual(['force', undefined]);
    });

    it('conjure-minor-elementals is the 2024 aura, not a summon', () => {
        const kinds = effectsOf('conjure-minor-elementals').map((e) => e.kind);

        expect(kinds).toEqual(['anchoredZone', 'damageBonus']);
        expect(effectsOf('conjure-minor-elementals')[1]).toMatchObject({
            roll: '+2d8',
            perMark: 'cme',
        });
    });

    it('wish drops the non-canon slot and action options', () => {
        const json = JSON.stringify(effectsOf('wish'));

        expect(json).not.toContain('restoreSpellSlot');
        expect(json).not.toContain('grantAction');
    });

    it('sanctuary also ends when the target deals damage', () => {
        const triggers = effectsOf('sanctuary')
            .filter((e) => e.kind === 'grantAbility')
            .map((e) => e.ability.trigger);

        expect(triggers).toContainEqual({
            event: 'damageTaken',
            role: 'source',
        });
    });

    it('enlargereduce offers two size options', () => {
        const [choice] = effectsOf('enlargereduce');

        const options = choice.kind === 'chooseOne' ? choice.options : [];

        expect(options).toHaveLength(2);
        expect(JSON.stringify(options[1])).toContain('-1d4');
    });
});

describe('finger-of-death zombie', () => {
    const spell = (): CastableSpell => ({
        id: 'fod',
        name: 'Finger of Death',
        level: 7,
        groupId: 'necromancy',
        definition: {
            dice: 7,
            dieSides: 8,
            damageBonus: 30,
            cost: 'action',
            targeting: { kind: 'enemy' },
            resolution: {
                kind: 'save',
                ability: 'constitution',
                onSuccess: 'half',
            },
            effects: effectsOf('finger-of-death') as never,
            raceModifiers: [],
        },
    });

    const cast = (creatureType: string) => {
        const base = makeParticipant({ id: 'c' });

        const caster = {
            ...base,
            spellcasting: {
                ...base.spellcasting,
                spellSlots: { '7': { max: 1, current: 1 } },
            },
        };

        const target = makeParticipant({
            id: 'e',
            side: ParticipantSide.ENEMY,
            hp: 5,
            maxHp: 5,
        });

        return castSpell({
            rules: DEFAULT_RULES,
            caster,
            spell: spell(),
            targetIds: ['e'],
            allParticipants: [
                caster,
                {
                    ...target,
                    abilities: { ...target.abilities, creatureType },
                },
            ],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [4, 4, 4, 4, 4, 4, 4],
            saveRolls: [{ participantId: 'e', roll: 1 }],
            rng: seq(0.5),
        });
    };

    it('raises a humanoid it kills as a zombie on the caster side', () => {
        expect(cast('humanoid').summons).toEqual([
            expect.objectContaining({
                unitId: 'srd-2024_zombie',
                ownerId: 'c',
                atTargetId: 'e',
            }),
        ]);
    });

    it('does not raise a non-humanoid', () => {
        expect(cast('beast').summons ?? []).toEqual([]);
    });
});
