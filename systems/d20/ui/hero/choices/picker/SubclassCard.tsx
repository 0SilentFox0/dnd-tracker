'use client';

import { useTranslations } from 'next-intl';

import { summarize } from '@/systems/d20/rules/classes/reference/summary';
import type { GameClassData, Subclass } from '@/systems/d20/types/classes';
import { ChoiceCard } from '@/systems/d20/ui/hero/choices/picker/ChoiceCard';

interface SubclassCardProps {
    cls: GameClassData;
    value?: string;
    locked?: boolean;
    onChange: (id: string) => void;
}

export function SubclassCard({
    cls,
    value,
    locked,
    onChange,
}: SubclassCardProps) {
    const t = useTranslations('choices');

    const levels = (s: Subclass) =>
        [...s.features]
            .sort((a, b) => a.level - b.level)
            .map(
                (f) =>
                    `${t('wizard.subclass.level', { level: f.level })}: ${f.description?.trim() || f.abilities.map((a) => a.name).join(', ') || t('wizard.subclass.noDescription')}`
            )
            .join('\n\n');

    return (
        <div className="grid gap-2 sm:grid-cols-2">
            {cls.subclasses.map((s) => {
                const first = s.features.find(
                    (f) => f.description
                )?.description;

                return (
                    <ChoiceCard
                        key={s.id}
                        control={{
                            role: 'radio',
                            checked: value === s.id,
                            disabled: locked && value !== s.id,
                            onClick: () => onChange(s.id),
                        }}
                        content={{
                            title: s.name,
                            name: s.name,
                            icon: s.icon,
                            summary: summarize(first),
                            description: () => levels(s),
                        }}
                    />
                );
            })}
        </div>
    );
}
