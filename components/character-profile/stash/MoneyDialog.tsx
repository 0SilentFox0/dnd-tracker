'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/labeled-input';
import { SelectField } from '@/components/ui/select-field';
import { type Coin, COINS } from '@/lib/constants/inventory';
import { useStashAction } from '@/lib/hooks/characters';
import { useDialogSession,useNotify } from '@/lib/hooks/common';
import type { CurrencyView } from '@/lib/hooks/systems';
import { changedFields } from '@/lib/utils/common/changed-fields';
import type { MoneyMode, Purse } from '@/types/inventory';

interface MoneyDialogProps {
    mode: MoneyMode;
    purse: Purse;
    currency?: CurrencyView;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

function CoinFields({
    uid,
    label,
    values,
    onChange,
}: {
    uid: string;
    label: (c: Coin) => string;
    values: Record<Coin, string>;
    onChange: (values: Record<Coin, string>) => void;
}) {
    return (
        <div className="grid grid-cols-3 gap-2">
            {COINS.map((c) => (
                <FormField key={c} label={label(c)} htmlFor={`${uid}-set-${c}`}>
                    <Input
                        id={`${uid}-set-${c}`}
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        value={values[c]}
                        onChange={(e) =>
                            onChange({ ...values, [c]: e.target.value })
                        }
                        className="h-11"
                    />
                </FormField>
            ))}
        </div>
    );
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

    const tf = useTranslations('common.form');

    const uid = useId();

    const action = useStashAction(campaignId, characterId);

    const notify = useNotify();

    const begin = useDialogSession(open);

    const label = (c: Coin) => (currency ? currency.label(c) : t(`coins.${c}`));

    const [amount, setAmount] = useState('1');

    const [coin, setCoin] = useState<Coin>('gp');

    const [note, setNote] = useState('');

    const [opened] = useState<Record<Coin, string>>({
        gp: String(purse.gp),
        sp: String(purse.sp),
        cp: String(purse.cp),
    });

    const [set, setSet] = useState(opened);

    const changed = Object.entries(changedFields(opened, set));

    const submit = async () => {
        const n = Math.floor(Number(amount));

        if (mode === 'set' && changed.length === 0) return onOpenChange(false);

        const isCurrent = begin();

        try {
            if (mode === 'set')
                await action.mutateAsync({
                    action: 'setMoney',
                    ...Object.fromEntries(
                        changed.map(([c, v]) => [c, Math.floor(Number(v))])
                    ),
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

            if (isCurrent()) onOpenChange(false);
        } catch (err) {
            notify((err as Error).message || t('errors.actionFailed'));
        }
    };

    const hint =
        mode === 'set'
            ? COINS.some((c) => !set[c].trim() || !(Number(set[c]) >= 0))
                ? tf('checkValues')
                : undefined
            : !(Number(amount) >= 1)
              ? tf('minOne')
              : mode === 'spend' && !note.trim()
                ? tf('noteRequired')
                : undefined;

    const invalid = hint !== undefined;

    return (
        <FormDialog
            dialog={{ open, onOpenChange, title: t(`purse.${mode}`) }}
            submit={{
                label: t('money.confirm'),
                canSubmit: !invalid,
                hint,
                pending: action.isPending,
            }}
            form={{ id: `${uid}-form` }}
            onSubmit={submit}
        >
            {mode === 'set' ? (
                <CoinFields
                    uid={uid}
                    label={label}
                    values={set}
                    onChange={setSet}
                />
            ) : (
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
                                onChange={(e) => setAmount(e.target.value)}
                                className="h-11 min-w-0"
                                autoFocus
                            />
                        </FormField>
                        <FormField
                            label={t('money.coin')}
                            htmlFor={`${uid}-coin`}
                        >
                            <SelectField
                                id={`${uid}-coin`}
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
                        htmlFor={`${uid}-note`}
                        required={mode === 'spend'}
                    >
                        <Input
                            id={`${uid}-note`}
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
