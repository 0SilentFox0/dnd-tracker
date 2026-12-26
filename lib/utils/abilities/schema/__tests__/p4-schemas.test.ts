import { describe, expect, it } from 'vitest';

import { ConditionSchema } from '../conditions';

import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import {
    SpellResolutionSchema,
    SpellTargetFilterSchema,
    ZoneTriggerSchema,
} from '@/lib/utils/spells/model/schema';

const ok = (s: { safeParse(v: unknown): { success: boolean } }, v: unknown) =>
    s.safeParse(v).success;

describe('p4 conditions', () => {
    it('parses the new conditions', () => {
        expect(
            ok(ConditionSchema, {
                type: 'targetSize',
                who: 'eventTarget',
                max: 'medium',
            })
        ).toBe(true);
        expect(
            ok(ConditionSchema, {
                type: 'targetSize',
                who: 'eventTarget',
                min: 'small',
                max: 'large',
            })
        ).toBe(true);
        expect(
            ok(ConditionSchema, {
                type: 'targetHasTag',
                who: 'eventTarget',
                tags: ['undead'],
            })
        ).toBe(true);
        expect(
            ok(ConditionSchema, { type: 'saveResult', result: 'fail' })
        ).toBe(true);
        expect(
            ok(ConditionSchema, {
                type: 'saveResult',
                result: 'success',
                byAtLeast: 5,
            })
        ).toBe(true);
        expect(
            ok(ConditionSchema, {
                type: 'onTerrain',
                who: 'self',
                kind: 'hazard',
            })
        ).toBe(true);
    });

    it('rejects bad size ranges and values', () => {
        expect(ok(ConditionSchema, { type: 'targetSize', who: 'eventTarget' })).toBe(
            false
        );
        expect(
            ok(ConditionSchema, {
                type: 'targetSize',
                who: 'eventTarget',
                min: 'large',
                max: 'small',
            })
        ).toBe(false);
        expect(
            ok(ConditionSchema, {
                type: 'saveResult',
                result: 'fail',
                byAtLeast: 0,
            })
        ).toBe(false);
        expect(
            ok(ConditionSchema, {
                type: 'onTerrain',
                who: 'self',
                kind: 'lava',
            })
        ).toBe(false);
    });
});

describe('p4 target filter', () => {
    it('parses new fields and keeps old rows valid', () => {
        expect(
            ok(SpellTargetFilterSchema, {
                sizes: { max: 'large' },
                conditions: ['grappledByCaster', 'prone'],
                excludeCreatureTypes: ['undead'],
                requiresLineOfSight: true,
            })
        ).toBe(true);
        expect(ok(SpellTargetFilterSchema, { creatureTypes: ['beast'] })).toBe(
            true
        );
    });

    it('rejects invalid values', () => {
        expect(
            ok(SpellTargetFilterSchema, { requiresLineOfSight: false })
        ).toBe(false);
        expect(ok(SpellTargetFilterSchema, { sizes: {} })).toBe(false);
        expect(
            ok(SpellTargetFilterSchema, { sizes: { min: 'huge', max: 'tiny' } })
        ).toBe(false);
    });
});

describe('p4 save resolution', () => {
    const save = {
        kind: 'save',
        ability: 'wisdom',
        onSuccess: 'none',
    };

    it('keeps old rows and parses new fields', () => {
        expect(ok(SpellResolutionSchema, save)).toBe(true);
        expect(
            ok(SpellResolutionSchema, {
                ...save,
                immunityAfterSave: { hours: 24 },
                saveModeIf: [
                    {
                        if: {
                            type: 'targetHasTag',
                            who: 'eventTarget',
                            tags: ['x'],
                        },
                        mode: 'advantage',
                    },
                ],
            })
        ).toBe(true);
    });

    it('rejects empty immunity and too many saveModeIf entries', () => {
        expect(
            ok(SpellResolutionSchema, { ...save, immunityAfterSave: {} })
        ).toBe(false);

        const entry = { if: { type: 'critical' }, mode: 'disadvantage' };

        expect(
            ok(SpellResolutionSchema, {
                ...save,
                saveModeIf: [entry, entry, entry, entry],
            })
        ).toBe(false);
    });
});

describe('p4 zone trigger and flags', () => {
    it('allows when in zone effects, plain zones stay valid', () => {
        expect(
            ok(ZoneTriggerSchema, {
                effects: [
                    {
                        kind: 'when',
                        if: { type: 'saveResult', result: 'fail' },
                        then: [{ kind: 'note', text: 'x' }],
                    },
                ],
            })
        ).toBe(true);
        expect(
            ok(ZoneTriggerSchema, { effects: [{ kind: 'note', text: 'x' }] })
        ).toBe(true);
    });

    it('parses flag extensions and old flags', () => {
        const base = { kind: 'flag' };

        expect(
            ok(EffectSchema, {
                ...base,
                flag: 'disadvantage',
                consumeOn: 'ownAttack',
            })
        ).toBe(true);
        expect(ok(EffectSchema, { ...base, flag: 'disadvantage' })).toBe(true);
        expect(
            ok(EffectSchema, {
                ...base,
                flag: 'advantageForAttackers',
                vsCreatureTypes: ['undead'],
            })
        ).toBe(true);
        expect(
            ok(EffectSchema, { ...base, flag: 'disadvantageForAttackers' })
        ).toBe(true);
    });
});
