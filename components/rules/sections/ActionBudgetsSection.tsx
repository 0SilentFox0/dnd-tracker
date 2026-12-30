'use client';

import { useTranslations } from 'next-intl';

import { BudgetList } from '../action-budgets/BudgetList';
import { CostTable } from '../action-budgets/CostTable';
import { LimitList } from '../action-budgets/LimitList';
import { ConflictNotes } from '../mechanics/ConflictNotes';
import { RadioCards } from '../RadioCards';
import { RulesSection } from '../RulesSection';

import { LoadingState } from '@/components/common/states';
import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import type { RulesFormState } from '@/lib/hooks/campaigns';
import {
    type ActionBudgetsState,
    useActionBudgets,
} from '@/lib/hooks/mechanics';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';
import { ACTION_BUDGET_PRESETS } from '@/lib/utils/rules/action-budgets/presets';

const ActionBudgetPreview = onDemand(
    'battle',
    () =>
        import('../action-budgets/ActionBudgetPreview').then(
            (m) => m.ActionBudgetPreview
        ),
    <LoadingState />
);

const MODES = ['system', 'own'] as const;

const RECORDED = ['keep', 'replace'] as const;

const EXTRA_ATTACKS = ['each', 'once'] as const;

function Switches({ state }: { state: ActionBudgetsState }) {
    const t = useTranslations('actionBudgets');

    const tr = useTranslations('rules.sections.actionBudgets');

    const { section, set } = state;

    return (
        <>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{tr('recorded')}</p>
                <HudSegmented
                    id="rules-actions-recorded"
                    label={tr('recorded')}
                    value={section.recorded}
                    options={RECORDED.map((value) => ({
                        value,
                        label: t(`recorded.${value}`),
                    }))}
                    onValueChange={(recorded) => set({ recorded })}
                />
                <p className="text-sm text-hud-muted">{t('recorded.hint')}</p>
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{tr('extraAttacks')}</p>
                <HudSegmented
                    id="rules-actions-extra-attacks"
                    label={tr('extraAttacks')}
                    value={section.extraAttacks}
                    options={EXTRA_ATTACKS.map((value) => ({
                        value,
                        label: t(`extraAttacks.${value}`),
                    }))}
                    onValueChange={(extraAttacks) => set({ extraAttacks })}
                />
                {section.extraAttacks === 'once' && (
                    <p className="text-sm text-hud-muted">
                        {t('extraAttacks.onceHint')}
                    </p>
                )}
            </div>
        </>
    );
}

function OwnRules({ state }: { state: ActionBudgetsState }) {
    const t = useTranslations('actionBudgets');

    const tx = useTranslator();

    const { pace, conflicts } = state;

    return (
        <>
            {!state.ownsActions && (
                <div className="space-y-1">
                    <p className="text-sm text-hud-muted">{t('presets')}</p>
                    <div className="flex flex-wrap gap-2">
                        {ACTION_BUDGET_PRESETS.map((preset) => (
                            <Button
                                key={preset.id}
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => state.set(preset.rules)}
                            >
                                {tx(preset.label)}
                            </Button>
                        ))}
                    </div>
                </div>
            )}
            <BudgetList state={state} />
            <CostTable state={state} />
            <LimitList state={state} />
            <Switches state={state} />
            <ConflictNotes
                conflicts={conflicts}
                textOf={({ code }) => t(`conflicts.${code}`)}
            />
            <p className="text-sm text-hud-ink">
                {pace.attacks === 0
                    ? t('pace.none')
                    : t('pace.heroes', { count: pace.attacks })}
                {pace.attacks > 0 &&
                    pace.multiplier !== 1 &&
                    pace.scalesEnemies &&
                    ` ${t('pace.enemies', { count: pace.multiplier })}`}
            </p>
        </>
    );
}

export function ActionBudgetsSection({ form }: { form: RulesFormState }) {
    const t = useTranslations('actionBudgets');

    const tr = useTranslations('rules.sections.actionBudgets');

    const state = useActionBudgets(form);

    const { section, readOnly, setMode } = state;

    return (
        <RulesSection mechanic="actionBudgets">
            <div className="@container space-y-4 py-3">
                {readOnly ? (
                    <p className="text-sm text-hud-muted">{t('readOnly')}</p>
                ) : (
                    <>
                        <RadioCards
                            name="rules-actions-mode"
                            label={tr('mode')}
                            value={section.mode}
                            options={MODES.map((value) => ({
                                value,
                                label: t(`mode.${value}.label`),
                                hint: t(`mode.${value}.hint`),
                            }))}
                            onChange={setMode}
                        />
                        {section.mode === 'own' && (
                            <>
                                <OwnRules state={state} />
                                <ActionBudgetPreview rules={form.data} />
                            </>
                        )}
                    </>
                )}
            </div>
        </RulesSection>
    );
}
