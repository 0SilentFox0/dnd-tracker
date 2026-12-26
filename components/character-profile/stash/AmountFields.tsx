'use client';

import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { type Coin, COINS } from '@/lib/constants/characters/inventory';
import type { MoneyMode } from '@/types/characters/inventory';

/** How much of which coin is gained or spent, and what for */
export function AmountFields({
    uid,
    mode,
    label,
    entry: { amount, coin, note },
    onChange,
}: {
    uid: string;
    mode: MoneyMode;
    label: (c: Coin) => string;
    entry: { amount: string; coin: Coin; note: string };
    onChange: {
        setAmount(amount: string): void;
        setCoin(coin: Coin): void;
        setNote(note: string): void;
    };
}) {
    const t = useTranslations('inventory');

    return (
        <>
            <div className="flex items-end gap-2">
                <FormField
                    label={t('money.amount')}
                    htmlFor={`${uid}-amount`}
                    className="min-w-0 flex-1"
                >
                    <Input
                        id={`${uid}-amount`}
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        value={amount}
                        onChange={(e) => onChange.setAmount(e.target.value)}
                        className="h-11 min-w-0"
                        autoFocus
                    />
                </FormField>
                <FormField label={t('money.coin')} htmlFor={`${uid}-coin`}>
                    <SelectField
                        id={`${uid}-coin`}
                        aria-label={t('money.coin')}
                        value={coin}
                        onValueChange={(v) => onChange.setCoin(v as Coin)}
                        triggerClassName="h-11 w-auto border-hud-line bg-hud-field text-hud-ink"
                        options={COINS.map((c) => ({
                            value: c,
                            label: label(c),
                        }))}
                    />
                </FormField>
            </div>
            <FormField
                label={
                    mode === 'spend'
                        ? t('money.noteSpend')
                        : t('money.noteGain')
                }
                htmlFor={`${uid}-note`}
                required={mode === 'spend'}
            >
                <Input
                    id={`${uid}-note`}
                    required={mode === 'spend'}
                    maxLength={200}
                    value={note}
                    onChange={(e) => onChange.setNote(e.target.value)}
                    className="h-11"
                />
            </FormField>
        </>
    );
}
