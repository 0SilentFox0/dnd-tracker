import { useTranslations } from 'next-intl';

import { SkillLevelControl } from './SkillLevelControl';

import { HudSection } from '@/components/hud/form';
import type { SkillLedgerView } from '@/lib/utils/characters/skills/view';

interface SkillsLedgerProps {
    view: SkillLedgerView;
    onCycle?: (skill: string) => void;
}

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export function SkillsLedger({ view, onCycle }: SkillsLedgerProps) {
    const t = useTranslations('characters.skills');

    const tg = useTranslations('gameTerms');

    const ts = useTranslations('characters.form.sections');

    return (
        <HudSection panel title={ts('skills')}>
            {view.budget.length > 0 && (
                <ul className="mb-3 flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                    {view.budget.map((b) => (
                        <li key={b.source}>
                            {t(`budget.${b.source}`, {
                                picked: b.picked,
                                allowed: b.allowed,
                            })}
                        </li>
                    ))}
                </ul>
            )}

            <ul className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                {view.rows.map((row) => (
                    <li
                        key={row.skill}
                        className="flex min-h-11 items-center gap-2 border-b border-hud-line/60 text-sm"
                    >
                        <span className="min-w-0 flex-1 truncate">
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
                        {row.sources.map((s) => (
                            <span
                                key={s.kind}
                                className="text-[10px] uppercase text-muted-foreground"
                            >
                                {t(`source.${s.kind}`)}
                            </span>
                        ))}
                        <span className="w-8 text-right tabular-nums">
                            {signed(row.bonus)}
                        </span>
                    </li>
                ))}
            </ul>
        </HudSection>
    );
}
