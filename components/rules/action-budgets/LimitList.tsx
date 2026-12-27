'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { useUseName } from './use-name';

import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { SelectField } from '@/components/ui/select-field';
import type { ActionBudgetsState } from '@/lib/hooks/mechanics';
import type { ActionUse } from '@/lib/utils/battle/economy/types';

export function LimitList({ state }: { state: ActionBudgetsState }) {
    const t = useTranslations('actionBudgets.limit');

    const tr = useTranslations('rules.sections.actionBudgets');

    const { section, uses, limits } = state;

    const nameOf = useUseName(uses);

    const free = uses.filter(
        (u) => !section.limits.some((l) => l.use === u.use)
    );

    return (
        <fieldset className="space-y-2">
            <legend className="hud-sc text-sm text-hud-soft">
                {tr('limits')}
            </legend>
            {section.limits.length === 0 && (
                <p className="text-sm text-hud-muted">{t('empty')}</p>
            )}
            {section.limits.map(({ use, perTurn }) => (
                <div key={use} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 text-sm text-hud-ink">
                        {t('perTurn', { use: nameOf(use) })}
                    </span>
                    <NumberInput
                        aria-label={t('perTurn', { use: nameOf(use) })}
                        className="w-16 text-center"
                        min={1}
                        max={9}
                        emptyValue={1}
                        value={perTurn}
                        onChange={(next: number) => limits.update(use, next)}
                    />
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t('remove', { use: nameOf(use) })}
                        onClick={() => limits.remove(use)}
                    >
                        <Trash2 aria-hidden />
                    </Button>
                </div>
            ))}
            {free.length > 0 && (
                <SelectField
                    aria-label={t('add')}
                    value=""
                    placeholder={t('add')}
                    onValueChange={(use) => limits.add(use as ActionUse)}
                    options={free.map((u) => ({
                        value: u.use,
                        label: nameOf(u.use),
                    }))}
                />
            )}
        </fieldset>
    );
}
