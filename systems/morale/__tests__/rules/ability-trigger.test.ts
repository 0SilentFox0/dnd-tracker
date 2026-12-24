import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { newTrigger } from '@/lib/utils/abilities/editor';
import {
    triggerDefinition,
    triggerMatches,
    triggerOptions,
} from '@/lib/utils/abilities/registry/triggers';
import { TriggerSchema } from '@/lib/utils/abilities/schema';

const me = makeParticipant({ id: 'me' });

const ally = makeParticipant({ id: 'ally' });

const foe = makeParticipant({ id: 'foe', side: ParticipantSide.ENEMY });

const matches = (
    trigger: { result: 'success' | 'fail' | 'any'; whose: 'self' | 'ally' },
    actorId: string,
    result: 'success' | 'fail'
) =>
    triggerMatches(
        { event: 'moraleCheck', ...trigger },
        { type: 'moraleCheck', actorId, result },
        me,
        [me, ally, foe]
    );

describe('moraleCheck trigger of the module', () => {
    it('a stored trigger parses, a broken one does not', () => {
        const trigger = { event: 'moraleCheck', result: 'any', whose: 'ally' };

        expect(TriggerSchema.parse(trigger)).toEqual(trigger);
        expect(
            TriggerSchema.safeParse({ event: 'moraleCheck', result: 'any' })
                .success
        ).toBe(false);
    });

    it.each([
        [
            'own success',
            { result: 'success', whose: 'self' },
            'me',
            'success',
            true,
        ],
        [
            'own failure',
            { result: 'success', whose: 'self' },
            'me',
            'fail',
            false,
        ],
        ['any result', { result: 'any', whose: 'self' }, 'me', 'fail', true],
        [
            'an ally, not self',
            { result: 'any', whose: 'self' },
            'ally',
            'fail',
            false,
        ],
        ['an ally', { result: 'fail', whose: 'ally' }, 'ally', 'fail', true],
        [
            'the owner is not its own ally',
            { result: 'any', whose: 'ally' },
            'me',
            'fail',
            false,
        ],
        [
            'a foe is not an ally',
            { result: 'any', whose: 'ally' },
            'foe',
            'fail',
            false,
        ],
    ] as const)('%s', (_name, trigger, actorId, result, expected) => {
        expect(matches(trigger, actorId, result)).toBe(expected);
    });

    it('the editor offers it in its group and fills a new one', () => {
        expect(triggerDefinition('moraleCheck')?.group).toBe('other');
        expect(triggerOptions('other', 'passive')).toEqual(['moraleCheck']);
        expect(newTrigger('moraleCheck')).toEqual({
            event: 'moraleCheck',
            result: 'success',
            whose: 'self',
        });
    });
});
