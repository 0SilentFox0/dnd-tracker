'use client';

import { useTranslations } from 'next-intl';

import { Label } from '@/components/ui/label';
import { Radio } from '@/components/ui/radio';
import { cn } from '@/lib/utils';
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
        <div
            role="radiogroup"
            aria-label={t('payTitle')}
            className="grid gap-2 @lg:grid-cols-2"
        >
            {PAY_CARDS.map((payment) => (
                <Label
                    variant="plain"
                    key={payment}
                    className={cn(
                        'mb-0 flex items-start gap-3 rounded-lg border p-3 font-normal',
                        payment === value
                            ? 'border-hud-accent bg-hud-panel-2'
                            : 'border-hud-accent/15',
                        disabled ? 'opacity-70' : 'cursor-pointer'
                    )}
                >
                    <Radio
                        name="rules-magic-payment"
                        className="mt-1"
                        checked={payment === value}
                        disabled={disabled}
                        onChange={() => onChange(payment)}
                    />
                    <span className="min-w-0">
                        <span className="block text-hud-ink">
                            {t(`pay.${payment}.label`)}
                        </span>
                        <span className="block text-sm text-hud-muted">
                            {t(
                                payment === 'system' && !hasTable
                                    ? 'pay.system.hintNoSlots'
                                    : `pay.${payment}.hint`
                            )}
                        </span>
                    </span>
                </Label>
            ))}
        </div>
    );
}
