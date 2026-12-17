'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
    ArrowLeft,
    Clapperboard,
    MoreHorizontal,
    Play,
    Save,
} from 'lucide-react';

import { DeckSceneSelect } from '../DeckSceneSelect';

import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { SaveButton } from '@/components/ui/save-button';
import { DECK_TITLE_MAX } from '@/lib/constants/show';
import { usePendingSaveStatus } from '@/lib/hooks/common';
import type { useDeckEditor } from '@/lib/hooks/show';
import { cn } from '@/lib/utils';
import type { SlideDeck } from '@/types/show';

export function DeckEditorHeader({
    campaignId,
    deck,
    editor,
    actions,
}: {
    campaignId: string;
    deck: SlideDeck;
    editor: ReturnType<typeof useDeckEditor>;
    actions: { startShow(): void; startDisabled: boolean };
}) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const tc = useTranslations('common');

    const [sceneOpen, setSceneOpen] = useState(false);

    const { draft, dispatch, dirty, saving } = editor;

    const status = usePendingSaveStatus({ isPending: saving, failed: false });

    const nameMissing = !draft.title.trim();

    const saveBlocked = nameMissing || editor.deckTooLarge;

    const save = () => void editor.save();

    return (
        <header className="sticky top-[var(--shell-header-h)] z-20 flex items-center gap-2 border-b border-hud-rule bg-hud-panel px-3 py-2 sm:gap-3 sm:px-4 sm:py-3 lg:static lg:shrink-0">
            <Button
                asChild
                variant="ghost"
                size="sm"
                data-tour="show.back"
                className="shrink-0"
            >
                <Link
                    href={`/campaigns/${campaignId}/dm/show`}
                    aria-label={t('deckEditor.back')}
                >
                    <ArrowLeft className="size-4" aria-hidden />
                    <span className="max-sm:hidden">
                        {t('deckEditor.back')}
                    </span>
                </Link>
            </Button>
            <Input
                aria-label={t('deckEditor.nameLabel')}
                aria-invalid={nameMissing || undefined}
                placeholder={t('deckEditor.nameLabel')}
                maxLength={DECK_TITLE_MAX}
                value={draft.title}
                onChange={(e) =>
                    dispatch({ type: 'rename', title: e.target.value })
                }
                className="min-w-0 flex-1 sm:max-w-sm sm:min-w-48"
            />
            <div className="max-sm:hidden">
                <DeckSceneSelect campaignId={campaignId} deck={deck} />
            </div>
            {editor.deckTooLarge && (
                <span role="alert" className="ml-auto text-xs text-hud-danger">
                    {te('budget.deck')}
                </span>
            )}
            <span
                role="status"
                className={cn(
                    'text-xs text-hud-muted max-sm:sr-only',
                    !editor.deckTooLarge && 'sm:ml-auto'
                )}
            >
                {nameMissing
                    ? t('deckEditor.nameRequired')
                    : dirty && !saving
                      ? te('workspace.unsaved')
                      : null}
            </span>
            <div
                data-header-actions
                className="flex items-center gap-3 max-sm:hidden"
            >
                <SaveButton
                    type="button"
                    variant="outline"
                    status={status}
                    dirty={dirty}
                    disabled={saveBlocked}
                    onClick={save}
                    className={cn(
                        dirty &&
                            !saveBlocked &&
                            'border-hud-accent/60 text-hud-accent'
                    )}
                />
                <Button
                    type="button"
                    disabled={actions.startDisabled}
                    onClick={actions.startShow}
                >
                    {t('startShow')}
                </Button>
            </div>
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
                        disabled={saveBlocked || saving || !dirty}
                        onSelect={save}
                    >
                        <Save aria-hidden />
                        {tc('actions.save')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        disabled={actions.startDisabled}
                        onSelect={actions.startShow}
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
        </header>
    );
}
