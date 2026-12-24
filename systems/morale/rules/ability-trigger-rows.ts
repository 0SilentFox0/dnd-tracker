import {
    findParticipant,
    sameSide,
    type SystemTriggerRows,
} from '@/lib/utils/battle/kit';

export const MORALE_TRIGGER_ROWS: SystemTriggerRows<'moraleCheck'> = {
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
        defaults: { result: 'success', whose: 'self' },
        matches: (t, e, owner, ps) => {
            if (
                e.type !== 'moraleCheck' ||
                (t.result !== 'any' && t.result !== e.result)
            )
                return false;

            const ownerId = owner.basicInfo.id;

            return t.whose === 'self'
                ? e.actorId === ownerId
                : e.actorId !== ownerId &&
                      sameSide(findParticipant(ps, e.actorId), owner);
        },
    },
};
