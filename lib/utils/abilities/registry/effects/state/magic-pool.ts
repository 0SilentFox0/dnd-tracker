import { type FieldMeta, TARGET_FIELD } from '../../fields';

import { amountSegment } from '@/lib/utils/abilities/registry/labels';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg } from '@/lib/utils/abilities/segments';
import type { BattleParticipant } from '@/types/battle';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

export const MAGIC_POOL_ROWS = {
    changeMana: {
        kind: 'changeMana' as const,
        static: false,
        fields: [
            {
                name: 'op',
                input: 'select',
                options: [{ value: 'add' }, { value: 'subtract' }],
            },
            { name: 'amount', input: 'amount' },
            TARGET_FIELD,
        ] as FieldMeta[],
        describe: (e: Of<'changeMana'>) => [
            seg('summary.effects.changeMana', {
                op: e.op,
                amount:
                    typeof e.amount === 'number'
                        ? seg('summary.amount.value', { value: e.amount })
                        : amountSegment(e.amount),
            }),
        ],
        apply: ({ participants }: { participants: BattleParticipant[] }) => ({
            participants,
            messages: [],
        }),
    },
};
