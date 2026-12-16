'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';

import { DeckSceneSelect } from '../DeckSceneSelect';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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

    const { draft, dispatch, dirty, saving } = editor;

    const status = usePendingSaveStatus({ isPending: saving, failed: false });

    const nameMissing = !draft.title.trim();

    return (
        <header
            className="sticky top-[var(--app-header-h,0px)] z-20 flex lg:static flex-wrap items-center gap-3 border-b border-hud-rule bg-hud-panel px-4 py-3 lg:shrink-0"
        >
            <Button asChild variant="ghost" size="sm" data-tour="show.back">
                <Link href={`/campaigns/${campaignId}/dm/show`}>
                    <ArrowLeft className="size-4" />
                    {t('deckEditor.back')}
                </Link>
            </Button>
            <Input
                aria-label={t('deckEditor.nameLabel')}
                placeholder={t('deckEditor.nameLabel')}
                maxLength={DECK_TITLE_MAX}
                value={draft.title}
                onChange={(e) =>
                    dispatch({ type: 'rename', title: e.target.value })
                }
                className="min-w-48 flex-1 sm:max-w-sm"
            />
            <DeckSceneSelect campaignId={campaignId} deck={deck} />
            {editor.deckTooLarge && (
                <span role="alert" className="ml-auto text-xs text-hud-danger">
                    {te('budget.deck')}
                </span>
            )}
            <span
                role="status"
                className={cn(
                    'text-xs text-hud-muted',
                    !editor.deckTooLarge && 'ml-auto'
                )}
            >
                {nameMissing
                    ? t('deckEditor.nameRequired')
                    : dirty && !saving
                      ? te('workspace.unsaved')
                      : null}
            </span>
            <SaveButton
                type="button"
                status={status}
                dirty={dirty}
                disabled={nameMissing || editor.deckTooLarge}
                onClick={() => void editor.save()}
            />
            <Button
                type="button"
                disabled={actions.startDisabled}
                onClick={actions.startShow}
            >
                {t('startShow')}
            </Button>
        </header>
    );
}
