import { useTranslations } from 'next-intl';

import { useAbilityText } from '@/lib/hooks/abilities';
import type { AbilityFlowSummary } from '@/lib/utils/abilities/segments';

export type LibrarySkill = {
    id: string;
    name: string;
    icon: string | null;
    mainSkillId: string | null;
    summary: AbilityFlowSummary[];
};

export function SlotPickerOption({
    skill: s,
    selected,
    used,
    onSelect,
}: {
    skill: LibrarySkill;
    selected: boolean;
    used: string | null;
    onSelect: () => void;
}) {
    const t = useTranslations('skillTree.picker');

    const abilityText = useAbilityText();

    const select = () => !used && onSelect();

    return (
        <li
            role="option"
            aria-selected={selected}
            aria-disabled={used ? 'true' : 'false'}
            tabIndex={used ? -1 : 0}
            onClick={select}
            onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;

                e.preventDefault();

                select();
            }}
            className={`picker-item ${selected ? 'on' : ''} ${used ? 'used' : ''}`}
        >
            <span className="font-medium">{s.name}</span>
            {s.summary.length > 0 && (
                <span className="block text-xs opacity-70">
                    {abilityText.flowsText(s.summary)}
                </span>
            )}
            {used && (
                <span className="text-xs text-[#b07842]">
                    {t('usedAt', { where: used })}
                </span>
            )}
        </li>
    );
}
