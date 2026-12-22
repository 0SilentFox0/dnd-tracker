'use client';

import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { cn } from '@/lib/utils';
import { sectionNumber } from '@/lib/utils/scenario/numbering';

export function SectionNav({
    order,
    index,
    ids,
    onGo,
    className,
}: {
    order: number | null;
    index: number;
    ids: string[];
    onGo: (id: string) => void;
    className?: string;
}) {
    const t = useTranslations('scenarioDesk.sections');

    const go = (to: number) => ids[to] && onGo(ids[to]);

    return (
        <span className={cn('sd-secnav', className)}>
            <HudButton
                type="button"
                aria-label={t('prev')}
                disabled={index <= 0}
                onClick={() => go(index - 1)}
            >
                <ChevronLeft className="size-4" aria-hidden />
            </HudButton>
            <span>
                {order !== null
                    ? `${sectionNumber(order, index)} / ${sectionNumber(order, ids.length - 1)}`
                    : `${index + 1} / ${ids.length}`}
            </span>
            <HudButton
                type="button"
                aria-label={t('next')}
                disabled={index >= ids.length - 1}
                onClick={() => go(index + 1)}
            >
                <ChevronRight className="size-4" aria-hidden />
            </HudButton>
        </span>
    );
}
