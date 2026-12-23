'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { PlayerQuizView } from '@/lib/hooks/characters';

type Draft = PlayerQuizView['draft'];

export function DraftRegenerateBar({
    generate,
    busy,
}: {
    generate: Draft['generate'];
    busy: boolean;
}) {
    const t = useTranslations('characters.draft');

    return (
        <div className="mb-4 flex flex-wrap gap-2">
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button type="button" variant="outline" disabled={busy}>
                        {t('regenerate')}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                    <DropdownMenuItem onSelect={generate.all}>
                        {t('regenAll')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={generate.name}>
                        {t('regenName')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={generate.scores}>
                        {t('regenScores')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={generate.backstory}>
                        {t('regenBackstory')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
