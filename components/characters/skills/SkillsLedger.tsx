import { useTranslations } from 'next-intl';

import { SkillLevelControl } from './SkillLevelControl';

import { HudSection } from '@/components/hud/form';
import type { SkillBudgetRow } from '@/lib/utils/characters/skills/ledger';
import type { SkillLedgerView } from '@/lib/utils/characters/skills/view';

interface SkillsLedgerProps {
    view: SkillLedgerView;
    onCycle?: (skill: string) => void;
    hideBudget?: readonly SkillBudgetRow['source'][];
    bare?: boolean;
}

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export function SkillsLedger({
    view,
    onCycle,
    hideBudget = [],
    bare,
}: SkillsLedgerProps) {
    const t = useTranslations('characters.skills');

    const tg = useTranslations('gameTerms');

    const ts = useTranslations('characters.form.sections');

    const budget = view.budget.filter((b) => !hideBudget.includes(b.source));

    return (
        <HudSection panel title={bare ? undefined : ts('skills')}>
            {budget.length > 0 && (
                <ul className="mb-3 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                    {budget.map((b) => (
                        <li key={b.source}>
                            {t(`budget.${b.source}`, {
                                picked: b.picked,
                                allowed: b.allowed,
                            })}
                        </li>
                    ))}
                </ul>
            )}

            <ul className="grid [grid-template-columns:repeat(auto-fill,minmax(min(100%,15rem),1fr))] gap-x-6">
                {view.rows.map((row) => (
                    <li
                        key={row.skill}
                        title={row.sources
                            .map((s) => t(`source.${s.kind}`))
                            .join(', ')}
                        className="flex min-h-[var(--row-h,2.75rem)] items-center gap-2 border-b border-hud-line/60 text-sm whitespace-nowrap"
                    >
                        <span className="min-w-0 flex-1">
                            {tg(`dndSkills.${row.skill}`)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {tg(`abilities.${row.ability}.short`)}{' '}
                            {signed(row.mod)}
                        </span>
                        <SkillLevelControl
                            level={row.level}
                            onCycle={onCycle && (() => onCycle(row.skill))}
                        />
                        <span className="w-8 text-right tabular-nums">
                            {signed(row.bonus)}
                        </span>
                    </li>
                ))}
            </ul>
        </HudSection>
    );
}
