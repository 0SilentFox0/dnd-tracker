import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { statWithModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { EffectSchema } from '@/lib/utils/abilities/schema';
import { movementBudget } from '@/lib/utils/battle/grid/movement/movement-budget';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant/sources/from-unit';
import { refreshFromSource } from '@/lib/utils/battle/participant/sources/refresh-from-source';
import { resolveSpellTargets } from '@/lib/utils/battle/spell/spell-targeting';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { resolveTargeting } from '@/lib/utils/battle/spell/targeting/values';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SpellTargetingSchema } from '@/lib/utils/spells/model/schema';

const foe = (
    id: string,
    abilities: { creatureType?: string; cr?: number },
    fly?: number
) => {
    const p = makeParticipant({ id, side: ParticipantSide.ENEMY });

    return {
        ...p,
        abilities: { ...p.abilities, ...abilities },
        battleData: { ...p.battleData, ...(fly && { movement: { fly } }) },
    };
};

const level = { spellLevel: 4 };

describe('matchesTargetFilter', () => {
    const filter = { creatureTypes: ['Beast'], maxCr: 2, maxCrPerLevel: 1 };

    it('beast maxCr 2 rejects CR 3 and a unit without type or CR', () => {
        expect(
            matchesTargetFilter(
                foe('a', { creatureType: 'beast', cr: 2 }),
                filter,
                level, DEFAULT_RULES
            )
        ).toBe(true);
        expect(
            matchesTargetFilter(
                foe('b', { creatureType: 'beast', cr: 3 }),
                filter,
                level, DEFAULT_RULES
            )
        ).toBe(false);
        expect(matchesTargetFilter(foe('c', {}), filter, level, DEFAULT_RULES)).toBe(false);
        expect(
            matchesTargetFilter(
                foe('d', { creatureType: 'beast' }),
                filter,
                level, DEFAULT_RULES
            )
        ).toBe(false);
        expect(
            matchesTargetFilter(
                foe('e', { creatureType: 'undead', cr: 1 }),
                filter,
                level, DEFAULT_RULES
            )
        ).toBe(false);
    });

    it('one slot above lets CR 3 through', () => {
        const cr3 = foe('b', { creatureType: ' BEAST ', cr: 3 });

        expect(
            matchesTargetFilter(
                cr3,
                filter,
                { spellLevel: 4, castLevel: 5 },
                DEFAULT_RULES
            )
        ).toBe(true);
        expect(
            matchesTargetFilter(
                cr3,
                filter,
                { spellLevel: 4, castLevel: 4 },
                DEFAULT_RULES
            )
        ).toBe(false);
    });

    it('fly movement rejects a walker', () => {
        expect(
            matchesTargetFilter(foe('w', {}), { movement: 'fly' }, level, DEFAULT_RULES)
        ).toBe(false);
        expect(
            matchesTargetFilter(foe('f', {}, 30), { movement: 'fly' }, level, DEFAULT_RULES)
        ).toBe(true);
    });

    it('no filter passes everyone', () => {
        expect(matchesTargetFilter(foe('w', {}), undefined, level, DEFAULT_RULES)).toBe(true);
    });
});

describe('resolveSpellTargets with filter', () => {
    const caster = makeParticipant({ id: 'c' });

    const targeting = SpellTargetingSchema.parse({
        kind: 'enemy',
        filter: { creatureTypes: ['beast'], maxCr: 2 },
    });

    const spell = { id: 's', groupId: null, level: 4 };

    it('a picked target that fails the filter is an error', () => {
        const ok = foe('a', { creatureType: 'beast', cr: 1 });

        const bad = foe('b', { creatureType: 'beast', cr: 5 });

        expect(
            resolveSpellTargets(
                [caster, ok, bad],
                caster,
                spell,
                resolveTargeting(targeting, null),
                ['a'], { map: null, rules: DEFAULT_RULES }
            )
        ).toMatchObject({ ok: true, targetIds: ['a'] });
        expect(
            resolveSpellTargets(
                [caster, ok, bad],
                caster,
                spell,
                resolveTargeting(targeting, null),
                ['b'], { map: null, rules: DEFAULT_RULES }
            )
        ).toMatchObject({ ok: false });
    });
});

describe('modifyStat atLeast for armor and speed', () => {
    const withEffect = (stat: 'armor' | 'speed', atLeast: number) => {
        const p = makeParticipant({ id: 'a' });

        return {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('e', {
                        abilityEffects: [
                            {
                                kind: 'modifyStat',
                                stat,
                                atLeast,
                                duration: { rounds: 3 },
                            },
                        ],
                    }),
                ],
            },
        };
    };

    it('armor 20 lifts 15 and does not lower 21', () => {
        const p = withEffect('armor', 20);

        expect(statWithModifiers([p], 'a', 'armor', 15)).toBe(20);
        expect(statWithModifiers([p], 'a', 'armor', 21)).toBe(21);
    });

    it('speed at least 60 raises the movement budget', () => {
        const p = withEffect('speed', 60);

        expect(
            movementBudget(
                { ...p, combatStats: { ...p.combatStats, speed: 30 } },
                DEFAULT_RULES
            )
        ).toBe(12);
    });

    it('schema: armor/speed atLeast needs a duration, abilities stay capped at 30', () => {
        expect(
            EffectSchema.safeParse({
                kind: 'modifyStat',
                stat: 'armor',
                atLeast: 20,
                duration: { rounds: 3 },
            }).success
        ).toBe(true);
        expect(
            EffectSchema.safeParse({
                kind: 'modifyStat',
                stat: 'speed',
                atLeast: 60,
            }).success
        ).toBe(false);
        expect(
            EffectSchema.safeParse({
                kind: 'modifyStat',
                stat: 'strength',
                atLeast: 40,
            }).success
        ).toBe(false);
        expect(
            EffectSchema.safeParse({
                kind: 'modifyStat',
                stat: 'strength',
                atLeast: 19,
            }).success
        ).toBe(true);
    });
});

describe('abilities.cr in the snapshot', () => {
    const unit = (cr?: number) =>
        ({
            id: 'u1',
            campaignId: 'c1',
            name: 'Звір',
            race: '',
            raceId: null,
            level: 1,
            strength: 10,
            dexterity: 10,
            constitution: 10,
            intelligence: 10,
            wisdom: 10,
            charisma: 10,
            armorClass: 12,
            initiative: 0,
            speed: 30,
            maxHp: 7,
            proficiencyBonus: 2,
            attacks: [],
            specialAbilities: [],
            knownSpells: [],
            immunities: [],
            morale: 0,
            maxTargets: 1,
            minTargets: 1,
            abilities: [],
            ...(cr !== undefined && { cr }),
        }) as unknown as UnitFromPrisma;

    it('monster CR is written and refreshed; a unit without CR has none', async () => {
        const monster = await createBattleParticipantFromUnit(
            unit(0.5),
            'b',
            ParticipantSide.ENEMY,
            1,
            undefined,
            DEFAULT_RULES
        );

        expect(monster.abilities.cr).toBe(0.5);

        const plain = await createBattleParticipantFromUnit(
            unit(),
            'b',
            ParticipantSide.ENEMY,
            1,
            undefined,
            DEFAULT_RULES
        );

        expect(plain.abilities.cr).toBeUndefined();
        expect(refreshFromSource(plain, monster).abilities.cr).toBe(0.5);
    });
});

describe('matchesTargetFilter: size, state, exclusion, sight', () => {
    const lvl = { spellLevel: 1 };

    const sized = (id: string, size: 'medium' | 'large') => {
        const p = makeParticipant({ id, side: ParticipantSide.ENEMY });

        return { ...p, abilities: { ...p.abilities, size } };
    };

    const caster = makeParticipant({ id: 'c' });

    const grappledBy = (
        p: ReturnType<typeof sized>,
        sourceId: string
    ): ReturnType<typeof sized> => ({
        ...p,
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('g', {
                    source: { participantId: sourceId },
                    effects: [{ type: 'grappled', value: 1 }],
                } as never),
            ],
        },
    });

    it('sizes.max', () => {
        const f = { sizes: { max: 'medium' as const } };

        expect(matchesTargetFilter(sized('m', 'medium'), f, lvl, DEFAULT_RULES)).toBe(true);
        expect(matchesTargetFilter(sized('l', 'large'), f, lvl, DEFAULT_RULES)).toBe(false);
    });

    it('grappledByCaster needs the caster as source', () => {
        const f = { conditions: ['grappledByCaster'] };

        const t = sized('m', 'medium');

        expect(
            matchesTargetFilter(grappledBy(t, 'c'), f, lvl, DEFAULT_RULES, {
                caster,
            })
        ).toBe(true);
        expect(
            matchesTargetFilter(grappledBy(t, 'other'), f, lvl, DEFAULT_RULES, {
                caster,
            })
        ).toBe(false);
        expect(matchesTargetFilter(grappledBy(t, 'c'), f, lvl, DEFAULT_RULES)).toBe(false);
    });

    it('conditions by marker key', () => {
        const t = sized('m', 'medium');

        const prone = {
            ...t,
            battleData: {
                ...t.battleData,
                activeEffects: [
                    makeEffect('p', { effects: [{ type: 'prone', value: 1 }] }),
                ],
            },
        };

        expect(matchesTargetFilter(prone, { conditions: ['prone'] }, lvl, DEFAULT_RULES)).toBe(
            true
        );
        expect(matchesTargetFilter(t, { conditions: ['prone'] }, lvl, DEFAULT_RULES)).toBe(
            false
        );
    });

    it('excludeCreatureTypes', () => {
        const f = { excludeCreatureTypes: ['undead'] };

        expect(
            matchesTargetFilter(foe('z', { creatureType: 'Undead' }), f, lvl, DEFAULT_RULES)
        ).toBe(false);
        expect(
            matchesTargetFilter(foe('b', { creatureType: 'beast' }), f, lvl, DEFAULT_RULES)
        ).toBe(true);
        expect(matchesTargetFilter(foe('n', {}), f, lvl, DEFAULT_RULES)).toBe(true);
    });

    it('requiresLineOfSight', () => {
        const a = {
            ...caster,
            battleData: { ...caster.battleData, position: { x: 2, y: 2 } },
        };

        const t = {
            ...sized('m', 'medium'),
            battleData: {
                ...sized('m', 'medium').battleData,
                position: { x: 5, y: 2 },
            },
        };

        const map = {
            cols: 10,
            rows: 10,
            background: null,
            opacity: 0.3,
            sightBlocked: ['3:2', '4:2'],
        } as never;

        const f = { requiresLineOfSight: true as const };

        expect(
            matchesTargetFilter(t, f, lvl, DEFAULT_RULES, { caster: a, map })
        ).toBe(false);
        expect(
            matchesTargetFilter(t, f, lvl, DEFAULT_RULES, {
                caster: a,
                map: null,
            })
        ).toBe(true);
    });

    it('an old filter behaves as before', () => {
        expect(
            matchesTargetFilter(
                foe('b', { creatureType: 'beast' }),
                { creatureTypes: ['beast'] },
                lvl, DEFAULT_RULES,
                { caster }
            )
        ).toBe(true);
    });
});
