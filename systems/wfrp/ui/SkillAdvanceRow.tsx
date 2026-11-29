'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { skillLabel } from './skill-label';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import {
    parseSkillAdvanceKey,
    skillDef,
} from '@/systems/wfrp/rules/skills/catalog';

export function SkillAdvanceRow({
    advanceKey: key,
    value,
    onChange,
    onRemove,
}: {
    advanceKey: string;
    value: number;
    onChange(v: number): void;
    onRemove(): void;
}) {
    const t = useTranslations('characters.wfrp');

    const tg = useTranslations('gameTerms');

    const { key: skillKey, spec: skillSpec } = parseSkillAdvanceKey(key);

    const label = skillDef(skillKey)
        ? skillLabel(tg, skillKey, skillSpec)
        : key;

    return (
        <li className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{label}</span>
            <BoundedNumberInput
                aria-label={`${label}: ${t('advances')}`}
                className="w-20"
                min={0}
                max={100}
                value={value}
                onCommit={onChange}
            />
            <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t('removeSkill', { name: label })}
                onClick={onRemove}
            >
                <X className="size-4" />
            </Button>
        </li>
    );
}
