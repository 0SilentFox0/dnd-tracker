'use client';

import { useTranslations } from 'next-intl';

import { RadioCards } from '../RadioCards';

import { payCardsOf } from '@/lib/utils/rules/magic-layers/payment';
import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';

export function PayCards({
    value,
    onChange,
    disabled,
    hasTable,
    weighed,
}: {
    value: MagicPayment;
    onChange: (payment: MagicPayment) => void;
    disabled: boolean;
    hasTable: boolean;
    weighed: boolean;
}) {
    const t = useTranslations('rulesBuilder.magic');

    return (
        <RadioCards
            name="rules-magic-payment"
            label={t('payTitle')}
            value={value}
            options={payCardsOf(weighed).map((payment) => ({
                value: payment,
                label: t(`pay.${payment}.label`),
                hint: t(
                    payment === 'system' && !hasTable
                        ? 'pay.system.hintNoSlots'
                        : `pay.${payment}.hint`
                ),
            }))}
            onChange={onChange}
            disabled={disabled}
        />
    );
}
