import { describe, expect, it } from 'vitest';

import { turnExhausted } from '../turn-exhausted';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { createMockParticipant } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { applyCondition5e } from '@/systems/d20/rules/conditions/apply';
import type { BattleParticipant } from '@/types/battle';

const used = () => {
    const p = createMockParticipant();

    return {
        ...p,
        actionFlags: {
            ...p.actionFlags,
            hasUsedAction: true,
            hasUsedBonusAction: true,
        },
    };
};

describe('turnExhausted', () => {
    it('дію витрачено, нічого не лишилось — вичерпано', () => {
        expect(turnExhausted(used(), [], DEFAULT_RULES)).toBe(true);
    });

    it('дію не витрачено — не вичерпано', () => {
        expect(turnExhausted(createMockParticipant(), [], DEFAULT_RULES)).toBe(
            false
        );
    });

    it('можливе повернення на старт — не вичерпано, без нього знову вичерпано', () => {
        expect(
            turnExhausted(used(), [], DEFAULT_RULES, { canReturn: true })
        ).toBe(false);
        expect(
            turnExhausted(used(), [], DEFAULT_RULES, { canReturn: false })
        ).toBe(true);
    });
});

describe('turnExhausted · дії 5e', () => {
    const prone = () =>
        applyCondition5e([used()], 'p1', {
            key: 'prone',
            rounds: 99,
            permanent: true,
            round: 1,
            source: { participantId: 'x', name: 'X' },
            sourceName: 'X',
            timedKey: 'test:prone',
            rules: DEFAULT_RULES,
        }).participants[0];

    it('лежачий із запасом руху при ввімкнених діях ще може підвестися', () => {
        expect(
            turnExhausted(prone(), [], DEFAULT_RULES, { coreActions: true })
        ).toBe(false);
    });

    it('без правил 5e (HOMM) лежачий не впливає, Ривок поза картою теж', () => {
        expect(
            turnExhausted(prone(), [], DEFAULT_RULES, { coreActions: false })
        ).toBe(true);

        const dashed = {
            ...used(),
            battleData: { ...used().battleData, extraMovement: 6 },
        };

        expect(
            turnExhausted(dashed, [], DEFAULT_RULES, { coreActions: false })
        ).toBe(true);
    });

    it('5e на карті: лишок руху (Ривок, Відхід) тримає хід відкритим; без позиції чи без руху — вичерпано', () => {
        const placed = {
            ...used(),
            battleData: { ...used().battleData, position: { x: 0, y: 0 } },
        };

        expect(
            turnExhausted(placed, [], DEFAULT_RULES, { coreActions: true })
        ).toBe(false);
        expect(
            turnExhausted(
                {
                    ...placed,
                    battleData: { ...placed.battleData, movementUsed: 99 },
                },
                [],
                DEFAULT_RULES,
                { coreActions: true }
            )
        ).toBe(true);
        expect(
            turnExhausted(
                {
                    ...used(),
                    battleData: {
                        ...used().battleData,
                        extraMovement: 6,
                        position: undefined,
                    },
                },
                [],
                DEFAULT_RULES,
                { coreActions: true }
            )
        ).toBe(true);
    });

    it('HOMM on a map: leftover movement keeps the turn open too', () => {
        const placed = {
            ...used(),
            battleData: { ...used().battleData, position: { x: 0, y: 0 } },
        };

        expect(
            turnExhausted(placed, [], DEFAULT_RULES, { coreActions: false })
        ).toBe(false);
    });

    it('an unused gear-swap bonus action does not keep the turn open', () => {
        const p = {
            ...used(),
            actionFlags: { ...used().actionFlags, hasUsedBonusAction: false },
        };

        expect(turnExhausted(p, [], DEFAULT_RULES)).toBe(true);
    });

    it('дію не витрачено — не вичерпано й при діях 5e', () => {
        expect(
            turnExhausted(createMockParticipant(), [], DEFAULT_RULES, {
                coreActions: true,
            })
        ).toBe(false);
    });
});

describe('turnExhausted · бонусна дія', () => {
    it('правила без бонусної дії: невикористаний слот не тримає хід', () => {
        const p = createMockParticipant();

        const spent = {
            ...p,
            actionFlags: { ...p.actionFlags, hasUsedAction: true },
        };

        expect(
            turnExhausted(spent, [], DEFAULT_RULES, { bonusAction: false })
        ).toBe(true);
    });

    it('бонусне закляття з вичерпаним слотом не тримає хід', () => {
        const p = createMockParticipant();

        const spent = {
            ...p,
            actionFlags: { ...p.actionFlags, hasUsedAction: true },
        };

        expect(
            turnExhausted(spent, [{ id: 'word', level: 1, cost: 'bonusAction' }], DEFAULT_RULES)
        ).toBe(true);
    });
});

describe('turnExhausted · режим керує рухом', () => {
    const spent = () => ({ ...used(), battleData: { ...used().battleData, position: { x: 1, y: 1 } } });

    it('movement left by the mode replaces the core speed budget', () => {
        expect(
            turnExhausted(spent(), [], DEFAULT_RULES, { movementLeft: 0 })
        ).toBe(true);
        expect(
            turnExhausted(spent(), [], DEFAULT_RULES, { movementLeft: 2 })
        ).toBe(false);
    });
});

describe('turnExhausted · a free ability', () => {
    const withSurge = (event: 'action' | 'bonusAction', spent: number) => {
        const surge = resolved({
            trigger: { event },
            effects: [
                {
                    kind: 'grantAction',
                    extraActions: 1,
                    free: true,
                    target: 'self',
                },
            ],
            limits: { perBattle: 1 },
        });

        const p = used();

        return {
            ...p,
            battleData: {
                ...p.battleData,
                resolvedAbilities: [surge],
                abilityUsage: { [surge.key]: { battle: spent } },
            },
        } as BattleParticipant;
    };

    it.each(['action', 'bonusAction'] as const)(
        'a free %s ability left keeps the turn, a used up one does not',
        (event) => {
            expect(
                turnExhausted(withSurge(event, 0), [], DEFAULT_RULES)
            ).toBe(false);
            expect(
                turnExhausted(withSurge(event, 1), [], DEFAULT_RULES)
            ).toBe(true);
        }
    );
});
