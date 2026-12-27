'use client';

import { useTranslations } from 'next-intl';

import { useBudgetName } from './budget-name';
import { useUseName } from './use-name';

import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import type { ActionBudgetsState } from '@/lib/hooks/mechanics';

const BASE = 'base';

export function CostTable({ state }: { state: ActionBudgetsState }) {
    const t = useTranslations('actionBudgets.cost');

    const tr = useTranslations('rules.sections.actionBudgets');

    const { section, uses, setCost } = state;

    const nameOf = useBudgetName(section.budgets);

    const actName = useUseName(uses);

    return (
        <fieldset className="space-y-1">
            <legend className="hud-sc text-sm text-hud-soft">
                {tr('costs')}
            </legend>
            {uses.map(({ use, move }) => {
                const row = section.costs[use];

                const name = actName(use);

                // a free attack or spell would never run out
                const min = use === 'attack' || use === 'spell' ? 1 : 0;

                return (
                    <div
                        key={use}
                        className="grid grid-cols-[minmax(0,1fr)_minmax(8rem,12rem)_4.5rem] items-center gap-2"
                    >
                        <span className="min-w-0 text-sm text-hud-ink">
                            {name}
                        </span>
                        <SelectField
                            aria-label={t('budget', { use: name })}
                            value={row?.budget ?? BASE}
                            onValueChange={(budget) =>
                                setCost(
                                    use,
                                    budget === BASE
                                        ? null
                                        : { budget, amount: row?.amount ?? 1 }
                                )
                            }
                            options={[
                                {
                                    value: BASE,
                                    label: t(move ? 'moveBase' : 'base'),
                                },
                                ...section.budgets.map((b) => ({
                                    value: b.id,
                                    label: nameOf(b.id),
                                })),
                            ]}
                        />
                        <NumberInput
                            aria-label={t('amount', { use: name })}
                            className="text-center"
                            min={min}
                            max={9}
                            emptyValue={min}
                            disabled={!row}
                            value={row?.amount}
                            onChange={(amount: number) =>
                                row && setCost(use, { ...row, amount })
                            }
                        />
                    </div>
                );
            })}
        </fieldset>
    );
}
