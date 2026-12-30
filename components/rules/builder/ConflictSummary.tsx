'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';

import { useConflictText } from '../mechanics/ConflictNotes';
import { useRulesBuilder } from './builder-context';

import { Disclosure } from '@/components/ui/disclosure';
import { useRuleConflicts } from '@/lib/hooks/mechanics';
import { useText } from '@/lib/i18n/react/use-text';
import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';
import { sectionLocation } from '@/lib/utils/rules/builder/group-view';
import type { RuleConflict } from '@/lib/utils/rules/conflicts/all';
import { scaleLabel } from '@/lib/utils/rules/scales/label';

/** The budget texts are outside the page's scope, as in the section itself */
const BudgetConflictText = onDemand('actionBudgets', () =>
    import('./BudgetConflictText').then((m) => m.BudgetConflictText)
);

/** Scales are a tab of the mechanics section */
const sectionKeyOf = ({ section }: RuleConflict) =>
    section === 'scales' ? 'customMechanics' : section;

function ConflictText({ item }: { item: RuleConflict }) {
    const mechanicText = useConflictText();

    const ts = useTranslations('rulesBuilder.scales.conflicts');

    const tm = useTranslations('rulesBuilder.magic.conflicts');

    const text = useText();

    switch (item.section) {
        case 'customMechanics':
            return mechanicText(item.conflict);
        case 'scales': {
            const { code, scale, threshold } = item.conflict;

            return code === 'unknownScale'
                ? ts(code)
                : ts(code, {
                      name: scale ? text(scaleLabel(scale)) : '',
                      threshold: threshold ?? '',
                  });
        }
        case 'magicLayers':
            return tm(item.conflict.code, {
                names: item.conflict.names?.map(text).join(', ') ?? '',
            });
        case 'actionBudgets':
            return <BudgetConflictText code={item.conflict.code} />;
    }
}

/** Every warning of the draft in one place; saving is never blocked */
export function ConflictSummary() {
    const t = useTranslations('rulesBuilder.conflicts');

    const { form, active, hrefOf } = useRulesBuilder();

    // a section outside the composition has nowhere to lead
    const conflicts = useRuleConflicts(form).filter(
        (item) => sectionKeyOf(item) in active
    );

    if (conflicts.length === 0) return null;

    const linkOf = (item: RuleConflict) => {
        const { group, subgroup } = sectionLocation(sectionKeyOf(item), active);

        const href = hrefOf(group, subgroup);

        return item.section === 'scales' ? `${href}&tab=scales` : href;
    };

    return (
        <div
            data-slot="rules-conflicts"
            className="rounded-lg px-3 py-2 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-edge)]"
        >
            <Disclosure
                className="border-0"
                chevronClassName="size-4"
                summary={
                    <span className="flex items-center gap-2">
                        <TriangleAlert
                            aria-hidden
                            className="size-4 shrink-0 text-hud-accent-fg"
                        />
                        {t('summary', { count: conflicts.length })}
                    </span>
                }
            >
                <ul className="mt-2 space-y-1 border-t border-hud-edge pt-2">
                    {conflicts.map((item, i) => (
                        <li key={i}>
                            <Link
                                href={linkOf(item)}
                                className="underline underline-offset-2"
                            >
                                <ConflictText item={item} />
                            </Link>
                        </li>
                    ))}
                </ul>
            </Disclosure>
        </div>
    );
}
