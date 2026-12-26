'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clapperboard, MoreHorizontal, Play, Save } from 'lucide-react';

import { DeckSceneSelect } from '../DeckSceneSelect';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { SlideDeck } from '@/types/media/show';

export function DeckHeaderMenu({
    campaignId,
    deck,
    dirty,
    save,
    show,
}: {
    campaignId: string;
    deck: SlideDeck;
    dirty: boolean;
    save: { run(): void; disabled: boolean };
    show: { start(): void; disabled: boolean };
}) {
    const t = useTranslations('show');

    const tc = useTranslations('common');

    const [sceneOpen, setSceneOpen] = useState(false);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={tc('actions.more')}
                        className="relative shrink-0 sm:hidden"
                    >
                        <MoreHorizontal aria-hidden />
                        {dirty && (
                            <span
                                aria-hidden
                                className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-hud-accent"
                            />
                        )}
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setSceneOpen(true)}>
                        <Clapperboard aria-hidden />
                        {t('sceneSelect.label')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={save.disabled}
                        onSelect={save.run}
                    >
                        <Save aria-hidden />
                        {tc('actions.save')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={show.disabled}
                        onSelect={show.start}
                    >
                        <Play aria-hidden />
                        {t('startShow')}
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <ResponsiveDialog
                hud
                open={sceneOpen}
                onOpenChange={setSceneOpen}
                title={t('sceneSelect.label')}
            >
                <DeckSceneSelect campaignId={campaignId} deck={deck} />
            </ResponsiveDialog>
        </>
    );
}
