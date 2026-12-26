import { useTranslations } from 'next-intl';
import { Check, Minus } from 'lucide-react';

import { PLAN_IDS } from '@/lib/constants/platform/plans';
import {
    COMPARE_SECTIONS,
    compareValue,
} from '@/lib/utils/billing/plan-display';

export function PlanCompareTable({ current }: { current: string }) {
    const t = useTranslations('billing.compare');

    const plans = useTranslations('billing.plans');

    return (
        <section className="space-y-3">
            <h2 className="hud-sc text-xl">{t('title')}</h2>
            <div className="ds-panel overflow-x-auto">
                <table className="w-full min-w-[34rem] text-sm">
                    <thead>
                        <tr className="text-left">
                            <td />
                            {PLAN_IDS.map((plan) => (
                                <th
                                    key={plan}
                                    scope="col"
                                    className={`px-4 py-3 text-center font-medium ${
                                        plan === current
                                            ? 'text-hud-accent-fg'
                                            : 'text-hud-ink'
                                    }`}
                                >
                                    {plans(`${plan}.name`)}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    {COMPARE_SECTIONS.map((section) => (
                        <tbody key={section.id}>
                            <tr>
                                <th
                                    scope="colgroup"
                                    colSpan={PLAN_IDS.length + 1}
                                    className="border-t border-hud-line px-4 pt-4 pb-1 text-left"
                                >
                                    <span className="hud-label">
                                        {t(`sections.${section.id}.title`)}
                                    </span>
                                    {section.id === 'storage' && (
                                        <span className="mt-1 block text-xs font-normal text-hud-muted">
                                            {t('sections.storage.note')}
                                        </span>
                                    )}
                                </th>
                            </tr>
                            {section.rows.map((row) => (
                                <tr key={row.key}>
                                    <th
                                        scope="row"
                                        className="px-4 py-2 text-left font-normal"
                                    >
                                        {t(`rows.${row.key}`)}
                                    </th>
                                    {PLAN_IDS.map((plan) => {
                                        const value = compareValue(plan, row);

                                        return (
                                            <td
                                                key={plan}
                                                className="px-4 py-2 text-center tabular-nums"
                                            >
                                                {typeof value === 'number' ? (
                                                    t(
                                                        row.kind === 'limit' &&
                                                            section.id ===
                                                                'storage'
                                                            ? 'upTo'
                                                            : 'count',
                                                        { count: value }
                                                    )
                                                ) : value ? (
                                                    <Check
                                                        aria-label={t('yes')}
                                                        className="mx-auto size-4"
                                                    />
                                                ) : (
                                                    <Minus
                                                        aria-label={t('no')}
                                                        className="mx-auto size-4 text-hud-faint"
                                                    />
                                                )}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    ))}
                </table>
            </div>
        </section>
    );
}
