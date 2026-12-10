import { describe, expect, it } from 'vitest';

import { describeEffect,EFFECT_REGISTRY } from '../effects';

import type { Effect } from '@/lib/utils/abilities/schema';

const cond = (extra: Record<string, unknown> = {}) =>
    ({
        kind: 'applyCondition',
        condition: 'grappled',
        duration: { rounds: 2 },
        ...extra,
    }) as Effect;

const params = (extra: Record<string, unknown>) =>
    describeEffect(cond(extra))[0].params ?? {};

const fields = EFFECT_REGISTRY.applyCondition.fields;

const visible = (name: string, value: Record<string, unknown>) =>
    fields.find((f) => f.name === name)?.visibleWhen?.(value) ?? true;

describe('applyCondition describe', () => {
    it('legacy row keeps its parameters', () => {
        const p = params({
            breakOnDamage: true,
            escapeDc: true,
            saveEnds: { ability: 'wisdom' },
        });

        expect(p).toMatchObject({
            breakOnDamage: 'yes',
            breakFrom: 'any',
            escape: 'caster',
            hasSave: 'yes',
            hasTally: 'no',
            allyHelp: 'no',
        });
    });

    it('numeric escapeDc is fixed', () => {
        expect(params({ escapeDc: 14 })).toMatchObject({
            escape: 'fixed',
            escapeDc: 14,
        });
    });

    it('tally with onFail', () => {
        expect(
            params({
                saveEnds: {
                    ability: 'constitution',
                    tally: {
                        successes: 3,
                        failures: 3,
                        onFail: [{ condition: 'petrified' }],
                    },
                },
            })
        ).toMatchObject({
            hasTally: 'yes',
            hasOnFail: 'yes',
            successes: 3,
            failures: 3,
        });
    });

    it('tally onFail banish is described', () => {
        const p = params({
            saveEnds: {
                ability: 'wisdom',
                tally: { successes: 1, failures: 1, onFail: [{ leaveMap: 'banish' }] },
            },
        });

        expect(p).toMatchObject({ hasOnFail: 'yes' });
        expect(JSON.stringify(p.onFail)).toContain('summary.effects.tallyBanish');
    });

    it('sourceSide and allyHelp', () => {
        expect(
            params({
                breakOnDamage: true,
                breakOnDamageFrom: 'sourceSide',
                endsOn: ['allyHelp'],
            })
        ).toMatchObject({ breakFrom: 'sourceSide', allyHelp: 'yes' });
    });
});

describe('applyCondition field visibility', () => {
    it('escapeDc shows for grappled and restrained only', () => {
        expect(visible('escapeDc', { condition: 'restrained' })).toBe(true);
        expect(visible('escapeDc', { condition: 'grappled' })).toBe(true);
        expect(visible('escapeDc', { condition: 'charmed' })).toBe(false);
    });

    it('breakOnDamageFrom needs breakOnDamage', () => {
        expect(visible('breakOnDamageFrom', { breakOnDamage: true })).toBe(
            true
        );
        expect(visible('breakOnDamageFrom', { breakOnDamage: false })).toBe(
            false
        );
        expect(visible('breakOnDamageFrom', {})).toBe(false);
    });
});
