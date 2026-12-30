import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { TRIGGER_REGISTRY } from '@/lib/utils/abilities/registry/triggers';
import type { Ability } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { CustomMechanic } from '@/lib/utils/rules/mechanics/custom-mechanics';
import { isForbiddenInMechanic } from '@/lib/utils/rules/mechanics/mechanic-fields';
import {
    previewMechanic,
    previewOdds,
} from '@/lib/utils/rules/mechanics/mechanic-preview';

const mechanic = (
    ability: Partial<Ability> = {},
    over: Partial<CustomMechanic> = {}
): CustomMechanic => ({
    id: 'm',
    name: 'Courage',
    enabled: true,
    appliesTo: 'all',
    ability: {
        id: 'a',
        name: 'Courage',
        trigger: { event: 'turnStart' },
        effects: [{ kind: 'tempHp', amount: 3 }],
        ...ability,
    },
    ...over,
});

const check = (success: unknown, failure: unknown[] = []) =>
    ({
        kind: 'check',
        dice: '1d10',
        atLeast: 6,
        success: [success],
        failure,
    }) as unknown as Ability['effects'][number];

const TRIGGERS: Ability['trigger'][] = [
    { event: 'battleStart' },
    { event: 'roundStart' },
    { event: 'roundEnd' },
    { event: 'turnStart' },
    { event: 'turnEnd' },
    { event: 'checkResolved', scale: 'courage', result: 'any', whose: 'ally' },
    { event: 'attack', phase: 'after', role: 'attacker' },
    { event: 'attack', phase: 'before', role: 'target', attackKind: 'ranged' },
    { event: 'hit', role: 'attacker', source: 'spell' },
    { event: 'hit', role: 'target', whose: 'ally', source: 'weapon' },
    { event: 'miss', role: 'target' },
    { event: 'damageTaken', role: 'target', minAmount: 30 },
    { event: 'damageTaken', role: 'source', damageKinds: ['fire'] },
    { event: 'healed', role: 'target', fromSpell: true },
    { event: 'healed', role: 'healer' },
    { event: 'saveResolved', result: 'fail', role: 'saver', ability: 'wisdom' },
    { event: 'saveResolved', result: 'any', role: 'caster' },
    { event: 'moved', cause: 'forced' },
    { event: 'kill', role: 'killer' },
    { event: 'kill', role: 'killerSide' },
    { event: 'kill', role: 'victimSide' },
    { event: 'lethalDamage' },
    {
        event: 'spellCast',
        phase: 'after',
        role: 'caster',
        school: 'evocation',
        spellLevels: [3],
        spellIds: ['s1'],
    },
    { event: 'spellCast', phase: 'after', role: 'target', whose: 'ally' },
    { event: 'checkResolved', scale: 'courage', result: 'fail', whose: 'ally' },
    { event: 'checkResolved', scale: 'courage', result: 'any', whose: 'self' },
    { event: 'reaction', on: 'hitAgainst' },
    { event: 'reaction', on: 'damageTaken', whose: 'ally' },
    { event: 'opportunity', on: 'leaveReach' },
    { event: 'opportunity', on: 'critical' },
    { event: 'opportunity', on: 'any' },
    { event: 'bonusAction' },
    { event: 'action' },
] as Ability['trigger'][];

const allowedEvents = () =>
    Object.keys(TRIGGER_REGISTRY).filter(
        (event) => event !== 'passive' && !isForbiddenInMechanic({ event })
    );

/** Sources whose events reach the abilities a participant holds; grant expiry runs granted ones only */
function emitterSources(): string {
    const roots = [
        'lib/utils/battle',
        'lib/utils/abilities/engine',
        'lib/server/battles',
        'systems',
    ];

    return roots
        .flatMap((root) =>
            readdirSync(root, { recursive: true, encoding: 'utf8' })
                .filter(
                    (file) =>
                        /\.ts$/.test(file) &&
                        !file.includes('__tests__') &&
                        !file.endsWith('grant-expiry.ts')
                )
                .map((file) => readFileSync(join(root, file), 'utf8'))
        )
        .join('\n');
}

describe('previewMechanic', () => {
    it('offers no trigger the battle never sends to a mechanic', () => {
        const sources = emitterSources();

        // the player starts it by hand, there is no event to emit
        const silent = allowedEvents().filter(
            (event) =>
                event !== 'bonusAction' && !sources.includes(`type: '${event}'`)
        );

        expect(silent).toEqual([]);
    });

    it('covers every trigger a mechanic may have', () => {
        const covered = new Set(TRIGGERS.map((t) => t.event));

        expect(allowedEvents().filter((e) => !covered.has(e as never))).toEqual(
            []
        );
    });

    it.each(TRIGGERS.map((t) => [JSON.stringify(t), t] as const))(
        'has a sample event for %s',
        (_label, trigger) => {
            for (const appliesTo of ['heroes', 'units'] as const) {
                // the fallen take nothing but a revival
                const effects: Ability['effects'] | undefined =
                    trigger.event === 'lethalDamage'
                        ? [{ kind: 'heal', amount: 4, revive: true }]
                        : undefined;

                const result = previewMechanic(
                    mechanic(
                        { trigger, ...(effects && { effects }) },
                        { appliesTo }
                    ),
                    DEFAULT_RULES,
                    1
                );

                expect(result.fired).toBe(true);
                expect(result.lines.length).toBeGreaterThan(0);
            }
        }
    );

    it('gives the same result for the same seed and never calls Math.random', () => {
        const random = vi.spyOn(Math, 'random');

        const m = mechanic({ effects: [check({ kind: 'extraTurn' })] });

        expect(previewMechanic(m, DEFAULT_RULES, 7)).toEqual(
            previewMechanic(m, DEFAULT_RULES, 7)
        );

        previewOdds(m, DEFAULT_RULES, 20);

        expect(random).not.toHaveBeenCalled();
    });

    it.each(['player', 'auto'] as const)(
        'rolls a %s check at once and reports the outcome',
        (rolls) => {
            const halt = { kind: 'forcedAction', action: 'halt', duration: 1 };

            const odds = previewOdds(
                mechanic({
                    rolls,
                    effects: [check({ kind: 'extraTurn' }, [halt])],
                }),
                DEFAULT_RULES,
                400
            );

            expect(odds.fired).toBe(1);
            expect(Math.abs(odds.extraTurn - 0.5)).toBeLessThan(0.1);
            expect(odds.skipsTurn).toBeCloseTo(1 - odds.extraTurn);
        }
    );

    it('only describes itself for a passive', () => {
        expect(
            previewMechanic(
                mechanic({
                    trigger: { event: 'passive' },
                    effects: [
                        { kind: 'modifyStat', stat: 'maxHp', flat: 5 },
                    ] as Ability['effects'],
                }),
                DEFAULT_RULES,
                1
            )
        ).toEqual({
            fired: false,
            lines: [],
            outcome: {
                extraTurn: false,
                skipsTurn: false,
                strikesBack: false,
            },
        });
    });

    it('previews a disabled mechanic too', () => {
        expect(
            previewMechanic(mechanic({}, { enabled: false }), DEFAULT_RULES, 1)
                .fired
        ).toBe(true);
    });
});

describe('a strike back in the preview', () => {
    const counter = mechanic({
        trigger: { event: 'attack', phase: 'after', role: 'target' },
        effects: [
            { kind: 'strikeBack', usesReaction: true },
        ] as unknown as Ability['effects'],
    });

    it('is reported with a line naming who strikes back', () => {
        const preview = previewMechanic(counter, DEFAULT_RULES, 1);

        expect(preview.fired).toBe(true);
        expect(preview.outcome.strikesBack).toBe(true);
        expect(preview.lines).toContainEqual(
            expect.objectContaining({
                message: 'rules.customMechanics.preview.strikeLine',
            })
        );
    });

    it('counts in the odds', () => {
        expect(previewOdds(counter, DEFAULT_RULES, 20).strikesBack).toBe(1);
    });
});

describe('the odds of the check of a base without degrees', () => {
    it('splits between success and failure', () => {
        const odds = previewOdds(
            mechanic({ effects: [check({ kind: 'extraTurn' })] }),
            DEFAULT_RULES,
            100
        ).check!;

        expect(odds.success + odds.failure).toBeCloseTo(1);
        expect(odds.criticalSuccess).toBe(0);
        expect(odds.criticalFailure).toBe(0);
    });
});
