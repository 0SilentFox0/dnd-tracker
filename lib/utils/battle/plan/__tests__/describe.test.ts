import { describe, expect, it } from 'vitest';

import { describeTrigger } from '../describe';

import type { PlanTrigger } from '@/types/battle-plan';

const trigger: PlanTrigger = {
    id: 't1',
    label: 'Reinforcements',
    mode: 'ask',
    repeat: false,
    enabled: true,
    when: { type: 'roundStart', round: 3 },
    conditions: [],
    actions: [
        { type: 'revealReserve', participantIds: ['a', 'b'] },
        { type: 'weather', weather: 'rain' },
    ],
};

const names = (ref: string) => ({ a: 'Goblin 1', b: 'Goblin 2' })[ref] ?? ref;

describe('describeTrigger', () => {
    it('maps event, actions and mode to keys with params', () => {
        expect(describeTrigger(trigger, names)).toEqual({
            when: { message: 'battlePlan.when.roundStart', params: { round: 3 } },
            actions: [
                {
                    message: 'battlePlan.action.revealReserve',
                    params: { names: 'Goblin 1, Goblin 2' },
                },
                {
                    message: 'battlePlan.action.weather',
                    params: { weather: { message: 'battleCommon.weather.rain' } },
                },
            ],
            mode: { message: 'battlePlan.mode.ask' },
        });
    });

    it('nests who refs and resolves participant names', () => {
        const result = describeTrigger(
            {
                ...trigger,
                mode: 'auto',
                when: {
                    type: 'hpCrossBelow',
                    who: { participantId: 'a' },
                    percent: 50,
                },
                actions: [{ type: 'weather', weather: null }],
            },
            names
        );

        expect(result.when).toEqual({
            message: 'battlePlan.when.hpCrossBelow',
            params: {
                who: {
                    message: 'battlePlan.who.participant',
                    params: { name: 'Goblin 1' },
                },
                percent: 50,
            },
        });
        expect(result.actions).toEqual([
            { message: 'battlePlan.action.weatherOff' },
        ]);
        expect(result.mode).toEqual({ message: 'battlePlan.mode.auto' });
    });
});
