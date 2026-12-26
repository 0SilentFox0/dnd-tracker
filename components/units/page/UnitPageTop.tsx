'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ChevronLeft, Pencil } from 'lucide-react';

import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useCanEditContent } from '@/lib/hooks/common';
import type { UnitPageModel } from '@/lib/utils/units/view/page-model';

export function UnitPageTop({
    model,
    hrefs,
}: {
    model: UnitPageModel;
    hrefs: { list: string; edit: string };
}) {
    const t = useTranslations('units.view');

    const canEdit = useCanEditContent();

    const { facts } = model.card;

    const tags = [
        facts.legendary ? t('tags.legendary') : null,
        model.magic ? t('tags.spellcaster') : null,
        facts.multiattack
            ? t('tags.multiattack', { count: facts.multiattack }) : null,
    ].filter(Boolean);

    return (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <Link
                href={hrefs.list}
                className="ds-interactive inline-flex items-center gap-1 rounded-lg py-1 pr-2 text-base text-hud-muted"
            >
                <ChevronLeft aria-hidden className="size-4" />
                {t('back')}
            </Link>
            <div className="flex flex-wrap items-center gap-2">
                {tags.map(tag => (
                    <HudPill key={tag} tone="accent">
                        {tag}
                    </HudPill>
                ))}
                {canEdit && (
                    <Button asChild variant="outline" size="sm">
                        <Link href={hrefs.edit}>
                            <Pencil aria-hidden className="size-4" />
                            {t('edit')}
                        </Link>
                    </Button>
                )}
            </div>
        </div>
    );
}
