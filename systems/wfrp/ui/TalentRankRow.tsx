'use client';

import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';

export function TalentRankRow({
    name,
    rank,
    onRank,
    onRemove,
}: {
    name: string;
    rank: number;
    onRank(v: number): void;
    onRemove(): void;
}) {
    const t = useTranslations('wfrpCareers.profile');

    return (
        <li className="flex items-center gap-2 text-sm">
            <span className="min-w-0 flex-1 truncate">{name}</span>
            <BoundedNumberInput
                aria-label={`${name}: ${t('rank')}`}
                className="min-h-11 w-20"
                min={1}
                max={20}
                value={rank}
                onCommit={onRank}
            />
            <Button
                type="button"
                variant="ghost"
                size="icon"
                className="min-w-11"
                aria-label={t('remove', { name })}
                onClick={onRemove}
            >
                <X className="size-4" />
            </Button>
        </li>
    );
}
