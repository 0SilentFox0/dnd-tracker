'use client';

import { useTranslations } from 'next-intl';

import { useTranslator } from '@/lib/hooks/systems-kit';
import { cn } from '@/lib/utils';
import type { Requirement } from '@/systems/d20/rules/choices/options/requirements';

interface RequirementListProps {
    items?: Requirement[];
    names?: Record<string, string>;
}

export function useRequirementText(names?: Record<string, string>) {
    const t = useTranslations('choices');

    const tg = useTranslator('gameTerms');

    return (r: Requirement): string => {
        if (r.kind === 'level')
            return t('requirement.level', { need: r.need, have: r.have });

        if (r.kind === 'ability')
            return t('requirement.ability', {
                abilities: r.abilities
                    .map((a) => tg(`abilities.${a}.label`))
                    .join(' / '),
                need: r.need,
                have: r.have,
            });

        if (r.kind === 'option')
            return t('requirement.option', {
                list: r.missing.map((id) => names?.[id] ?? id).join(', '),
            });

        if (r.kind === 'manual')
            return t('requirement.manual', { text: r.text });

        return r.text;
    };
}

export function RequirementList({ items = [], names }: RequirementListProps) {
    const text = useRequirementText(names);

    if (items.length === 0) return null;

    return (
        <ul className="space-y-0.5 px-2 pt-1 text-xs">
            {items.map((r, i) => (
                <li
                    key={i}
                    className={cn(r.met ? 'text-hud-muted' : 'text-hud-danger')}
                >
                    {r.met && <span aria-hidden="true">✓ </span>}
                    {text(r)}
                </li>
            ))}
        </ul>
    );
}
