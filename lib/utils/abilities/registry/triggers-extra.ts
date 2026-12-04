import { ATTACK_KIND, id, sameSide, type TriggerDefinition } from './trigger-kit';

import { findParticipant } from '@/lib/utils/abilities/engine/core/participants';
import type { TriggerEvent } from '@/lib/utils/abilities/schema';
import { seg } from '@/lib/utils/abilities/segments';

type ExtraEvent = 'moraleCheck' | 'reaction' | 'action' | 'bonusAction' | 'rest';

export const EXTRA_TRIGGER_ROWS: {
    [E in ExtraEvent & TriggerEvent]: TriggerDefinition<E>;
} = {
    moraleCheck: {
        event: 'moraleCheck',
        group: 'other',
        fields: [
            {
                name: 'result',
                input: 'select',
                options: [
                    { value: 'success' },
                    { value: 'fail' },
                    { value: 'any' },
                ],
            },
            {
                name: 'whose',
                input: 'select',
                options: [{ value: 'self' }, { value: 'ally' }],
            },
        ],
        matches: (t, e, o, ps) => {
            if (
                e.type !== 'moraleCheck' ||
                (t.result !== 'any' && t.result !== e.result)
            )
                return false;

            return t.whose === 'self'
                ? e.actorId === id(o)
                : e.actorId !== id(o) &&
                      sameSide(findParticipant(ps, e.actorId), o);
        },
    },
    reaction: {
        event: 'reaction',
        group: 'incoming',
        fields: [
            {
                name: 'on',
                input: 'select',
                options: [{ value: 'hitAgainst' }, { value: 'damageTaken' }],
            },
            {
                name: 'whose',
                input: 'select',
                optional: true,
                options: [{ value: 'self' }, { value: 'ally' }],
            },
            ATTACK_KIND,
            { name: 'rangeFt', input: 'number', optional: true },
        ],
        matches: (t, e, o) =>
            e.type === 'reaction' &&
            e.on === t.on &&
            e.reactorId === id(o) &&
            (!t.attackKind || t.attackKind === e.attackKind) &&
            ((t.whose ?? 'self') === 'self'
                ? e.targetId === id(o)
                : e.targetId !== id(o)),
        describe: (t) => [
            ...(t.whose === 'ally'
                ? [seg('summary.triggers.reactionAlly')]
                : []),
            ...(t.rangeFt
                ? [seg('summary.triggers.rangeFt', { n: t.rangeFt })]
                : []),
        ],
    },
    action: {
        event: 'action',
        group: 'myTurn',
        fields: [],
        matches: (_t, e, o) => e.type === 'action' && e.actorId === id(o),
    },
    bonusAction: {
        event: 'bonusAction',
        group: 'myTurn',
        fields: [],
        matches: (_t, e, o) => e.type === 'bonusAction' && e.actorId === id(o),
    },
    rest: {
        event: 'rest',
        group: 'boundaries',
        fields: [
            {
                name: 'kind',
                input: 'select',
                options: [{ value: 'short' }, { value: 'long' }, { value: 'any' }],
            },
        ],
        matches: (t, e, o) =>
            e.type === 'rest' &&
            e.actorId === id(o) &&
            (t.kind === 'any' || t.kind === e.kind),
        describe: (t) =>
            t.kind === 'any' ? [] : [seg('summary.triggers.rest', { kind: t.kind })],
    },
};
