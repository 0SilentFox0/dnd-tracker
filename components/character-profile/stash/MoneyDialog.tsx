'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { type Coin, COINS } from '@/lib/constants/inventory';
import { useStashAction } from '@/lib/hooks/characters';
import { useNotify } from '@/lib/hooks/common';
import type { CurrencyView } from '@/lib/hooks/systems';
import type { Purse } from '@/types/inventory';

export type MoneyMode = 'spend' | 'gain' | 'set';

const FORM_ID = 'money-form';

interface MoneyDialogProps {
    mode: MoneyMode;
    purse: Purse;
    currency?: CurrencyView;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function MoneyDialog({
    mode,
    purse,
    currency,
    open,
    onOpenChange,
}: MoneyDialogProps) {
    const { campaignId, characterId } = useProfile();

    const t = useTranslations('inventory');

    const action = useStashAction(campaignId, characterId);

    const notify = useNotify();

    const label = (c: Coin) => (currency ? currency.label(c) : t(`coins.${c}`));

    const [amount, setAmount] = useState('1');

    const [coin, setCoin] = useState<Coin>('gp');

    const [note, setNote] = useState('');

    const [set, setSet] = useState<Record<Coin, string>>({
        gp: String(purse.gp),
        sp: String(purse.sp),
        cp: String(purse.cp),
    });

    const submit = async () => {
        const n = Math.floor(Number(amount));

        try {
            if (mode === 'set')
                await action.mutateAsync({
                    action: 'setMoney',
                    gp: Math.max(0, Math.floor(Number(set.gp))),
                    sp: Math.max(0, Math.floor(Number(set.sp))),
                    cp: Math.max(0, Math.floor(Number(set.cp))),
                });
            else if (mode === 'spend')
                await action.mutateAsync({
                    action: 'spend',
                    amount: n,
                    coin,
                    note: note.trim(),
                });
            else
                await action.mutateAsync({
                    action: 'gain',
                    amount: n,
                    coin,
                    ...(note.trim() && { note: note.trim() }),
                });

            onOpenChange(false);
        } catch (err) {
            notify((err as Error).message || t('errors.actionFailed'));
        }
    };

    const invalid =
        mode === 'set'
            ? COINS.some((c) => !(Number(set[c]) >= 0))
            : !(Number(amount) >= 1) || (mode === 'spend' && !note.trim());

    return (
        <FormDialog
            dialog={{ open, onOpenChange, title: t(`purse.${mode}`) }}
            submit={{
                label: t('money.confirm'),
                canSubmit: !invalid,
                pending: action.isPending,
            }}
            form={{ id: FORM_ID }}
            onSubmit={submit}
        >
            {mode === 'set' ? (
                <div className="grid grid-cols-3 gap-2">
                    {COINS.map((c) => (
                        <FormField
                            key={c}
                            label={label(c)}
                            htmlFor={`money-set-${c}`}
                        >
                            <Input
                                id={`money-set-${c}`}
                                type="number"
                                min={0}
                                step={1}
                                inputMode="numeric"
                                value={set[c]}
                                onChange={(e) =>
                                    setSet({ ...set, [c]: e.target.value })
                                }
                                className="h-11"
                            />
                        </FormField>
                    ))}
                </div>
            ) : (
                <>
                    <div className="flex items-end gap-2">
                        <FormField
                            label={t('money.amount')}
                            htmlFor="money-amount"
                            className="min-w-0 flex-1"
                        >
                            <Input
                                id="money-amount"
                                type="number"
                                min={1}
                                step={1}
                                inputMode="numeric"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                className="h-11 min-w-0"
                                autoFocus
                            />
                        </FormField>
                        <FormField label={t('money.coin')}>
                            <SelectField
                                aria-label={t('money.coin')}
                                value={coin}
                                onValueChange={(v) => setCoin(v as Coin)}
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
                        htmlFor="money-note"
                        required={mode === 'spend'}
                    >
                        <Input
                            id="money-note"
                            required={mode === 'spend'}
                            maxLength={200}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            className="h-11"
                        />
                    </FormField>
                </>
            )}
        </FormDialog>
    );
}
