'use client';

import { useTranslations } from 'next-intl';

import { RadioCards } from '../RadioCards';

import { PAY_CARDS } from '@/lib/utils/rules/magic-layers/cards';
import type { MagicPayment } from '@/lib/utils/rules/magic-layers/schema';

export function PayCards({
    value,
    onChange,
    disabled,
    hasTable,
}: {
    value: MagicPayment;
    onChange: (payment: MagicPayment) => void;
    disabled: boolean;
    hasTable: boolean;
}) {
    const t = useTranslations('rulesBuilder.magic');

    return (
        <RadioCards
            name="rules-magic-payment"
            label={t('payTitle')}
            value={value}
            options={PAY_CARDS.map((payment) => ({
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
