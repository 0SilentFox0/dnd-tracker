'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { Plus, Trash2 } from 'lucide-react';

import { useBudgetName } from './budget-name';

import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { WORLD_SESSION_COLORS } from '@/lib/constants/campaign/world';
import type { ActionBudgetsState } from '@/lib/hooks/mechanics';
import { MAIN_BUDGET } from '@/lib/utils/rules/action-budgets/schema';

export function BudgetList({ state }: { state: ActionBudgetsState }) {
    const t = useTranslations('actionBudgets.budget');

    const tc = useTranslations('rulesBuilder.scales.editor');

    const tr = useTranslations('rules.sections.actionBudgets');

    const id = useId();

    const { section, budgets } = state;

    const nameOf = useBudgetName(section.budgets);

    return (
        <fieldset className="space-y-2">
            <legend className="hud-sc text-sm text-hud-soft">
                {tr('budgets')}
            </legend>
            {section.budgets.map((budget) => (
                <div
                    key={budget.id}
                    className="flex flex-wrap items-end gap-2 rounded-lg border border-hud-accent/15 p-3"
                >
                    <div className="min-w-32 flex-1 space-y-1">
                        <Label htmlFor={`${id}-${budget.id}-name`}>
                            {t('name')}
                        </Label>
                        <Input
                            id={`${id}-${budget.id}-name`}
                            maxLength={40}
                            value={budget.name}
                            placeholder={nameOf(budget.id)}
                            onChange={(e) =>
                                budgets.update(budget.id, {
                                    name: e.target.value,
                                })
                            }
                        />
                    </div>
                    <div className="w-20 space-y-1">
                        <Label htmlFor={`${id}-${budget.id}-turn`}>
                            {t('perTurn')}
                        </Label>
                        <NumberInput
                            id={`${id}-${budget.id}-turn`}
                            className="text-center"
                            min={budget.id === MAIN_BUDGET ? 1 : 0}
                            max={9}
                            emptyValue={budget.id === MAIN_BUDGET ? 1 : 0}
                            value={budget.perTurn}
                            onChange={(perTurn: number) =>
                                budgets.update(budget.id, { perTurn })
                            }
                        />
                    </div>
                    <HudSegmented
                        id={`${id}-${budget.id}-color`}
                        label={`${t('color')}: ${nameOf(budget.id)}`}
                        value={budget.color}
                        options={WORLD_SESSION_COLORS.map((color, i) => ({
                            value: color,
                            label: tc('colorOption', { n: i + 1 }),
                            icon: (
                                <span
                                    className="block size-4 rounded-full"
                                    style={{ backgroundColor: color }}
                                />
                            ),
                        }))}
                        onValueChange={(color) =>
                            budgets.update(budget.id, { color })
                        }
                    />
                    {budget.id !== MAIN_BUDGET && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('remove', { name: nameOf(budget.id) })}
                            onClick={() => budgets.remove(budget.id)}
                        >
                            <Trash2 aria-hidden />
                        </Button>
                    )}
                </div>
            ))}
            {budgets.canAdd && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={budgets.add}
                >
                    <Plus aria-hidden />
                    {t('add')}
                </Button>
            )}
        </fieldset>
    );
}
