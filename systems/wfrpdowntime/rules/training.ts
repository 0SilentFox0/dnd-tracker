import type { PurchaseDiscount } from '@/systems/wfrpcareers/rules/advancement/extension-types';

/** A Training Endeavour makes one later advance cheaper; undoing the advance gives it back */
export const TRAINING_DISCOUNT: PurchaseDiscount = {
    quote: ({ downtime }, { kind, key }) => {
        const credit = downtime?.training;

        return credit && credit.kind === kind && credit.key === key
            ? credit.discount
            : undefined;
    },
    spend: (c) => {
        if (!c.downtime) return c;

        const { training: _training, ...rest } = c.downtime;

        return { ...c, downtime: rest };
    },
    restore: (c, { kind, key, discount }) => {
        if (
            c.downtime?.training ||
            !discount ||
            (kind !== 'characteristic' && kind !== 'skill')
        )
            return null;

        return {
            ...c,
            downtime: {
                ...(c.downtime ?? { ailments: [] }),
                training: { kind, key, discount },
            },
        };
    },
};
