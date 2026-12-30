'use client';

import { type ComponentProps, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Eye } from 'lucide-react';

import { LoreChapterEditor } from './LoreChapterEditor';
import { LoreChapterList } from './LoreChapterList';

import { ErrorState, LoadingState } from '@/components/common/states';
import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { DraftSaveStatus } from '@/components/rich-page/DraftSaveStatus';
import { Button } from '@/components/ui/button';
import {
    useCampaignLore,
    useCampaignLoreDraft,
    useCampaignLoreSaving,
    useLoreAddressChapter,
    useLoreAddressSync,
    useLoreBookLink,
    useLoreChapters,
} from '@/lib/hooks/campaign-lore';
import { useConfirm } from '@/lib/hooks/common';
import { useRichPageImage } from '@/lib/hooks/world';
import { loreVisibility } from '@/lib/utils/campaign/lore-visibility';
import type { CampaignLore } from '@/types/campaign/lore';

export function LorePanel({
    campaignId,
    active,
    statusSlot,
}: {
    campaignId: string;
    active: boolean;
    /** Where the page header shows that the text saves by itself */
    statusSlot: HTMLElement | null;
}) {
    const saving = useCampaignLoreSaving(campaignId);

    const [ready, setReady] = useState(false);

    // the draft is seeded once, with a read made after any write left by the last editor
    const lore = useCampaignLore(campaignId, { enabled: !ready && !saving });

    const fresh =
        lore.isFetchedAfterMount && !lore.isFetching && !lore.isError;

    if (!ready && fresh && !saving) setReady(true);

    if (!ready && lore.isError)
        return (
            <ErrorState
                error={lore.error}
                onRetry={() => void lore.refetch()}
            />
        );

    if (!ready || !lore.data)
        return <LoadingState variant="form" count={1} />;

    return (
        <LoreDesk
            campaignId={campaignId}
            lore={lore.data}
            active={active}
            statusSlot={statusSlot}
        />
    );
}

/** The autosave line of the page header, or the bar of a lost save */
function LoreStatus({
    status,
    slot,
    actions,
}: {
    status: ComponentProps<typeof DraftSaveStatus>['status'];
    slot: HTMLElement | null;
    actions: { reload: () => Promise<unknown>; retry: () => Promise<unknown> };
}) {
    const t = useTranslations('ruleBook.lore');

    const tDraft = useTranslations('richPage.draft');

    const confirm = useConfirm();

    const reload = async () => {
        const ok = await confirm({
            title: t('editor.reloadTitle'),
            description: t('editor.reloadHint'),
            confirmLabel: t('editor.reload'),
            destructive: true,
        });

        if (ok) await actions.reload();
    };

    const { state } = status;

    // a lost save must be seen from anywhere in a long chapter
    if (state === 'conflict' || state === 'error')
        return (
            <div
                data-float-bar="page"
                className="sticky bottom-[var(--rail-bottom-active,0px)] z-20 rounded-lg bg-hud-page"
            >
                <DraftSaveStatus
                    status={status}
                    reload={() => void reload()}
                    retry={() => void actions.retry()}
                />
            </div>
        );

    return (
        slot &&
        createPortal(
            <p role="status" className="text-sm text-hud-muted">
                {t('editor.autosave', { state: tDraft(state) })}
            </p>,
            slot
        )
    );
}

function LoreDesk({
    campaignId,
    lore,
    active,
    statusSlot,
}: {
    campaignId: string;
    lore: CampaignLore;
    active: boolean;
    statusSlot: HTMLElement | null;
}) {
    const t = useTranslations('ruleBook.lore');

    const tRules = useTranslations('rules');

    const { values, edit, status, actions } = useCampaignLoreDraft(
        campaignId,
        lore
    );

    const { chapters } = values;

    const {
        chapter,
        index,
        titleOf,
        actions: chapterActions,
    } = useLoreChapters(
        chapters,
        (next) => edit({ chapters: next }),
        useLoreAddressChapter()
    );

    useLoreAddressSync(chapter?.id, active);

    const image = useRichPageImage(campaignId, 'campaignLore');

    const { flush } = actions;

    useEffect(() => {
        if (!active) void flush();
    }, [active, flush]);

    const seen = chapter && loreVisibility(chapter.doc);

    const book = useLoreBookLink(
        campaignId,
        status.state,
        flush,
        seen === 'open' || seen === 'mixed' ? chapter?.id : undefined
    );

    return (
        <div className="space-y-4">
            <OnboardingHint
                id="dm.world-lore"
                texts={{ title: t('hint.title'), body: t('hint.body') }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-hud-muted">{t('editor.intro')}</p>
                <Button asChild variant="outline" size="sm">
                    <Link href={book.href} onClick={book.onClick}>
                        <Eye aria-hidden />
                        {tRules('ruleBook.playerView')}
                    </Link>
                </Button>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[13rem_minmax(0,1fr)]">
                <LoreChapterList
                    chapters={chapters}
                    selectedId={chapter?.id}
                    titleOf={titleOf}
                    // a picture on its way lands in the open chapter only
                    locked={image.uploading}
                    onSelect={chapterActions.select}
                    onAdd={chapterActions.add}
                />
                {chapter ? (
                    <LoreChapterEditor
                        key={chapter.id}
                        campaignId={campaignId}
                        image={image}
                        chapter={chapter}
                        title={titleOf(chapter)}
                        position={{
                            first: index === 0,
                            last: index === chapters.length - 1,
                        }}
                        actions={{
                            rename: (title) =>
                                chapterActions.change(chapter.id, { title }),
                            write: (doc) =>
                                chapterActions.change(chapter.id, { doc }),
                            move: chapterActions.move,
                            remove: () => void chapterActions.remove(chapter),
                        }}
                    />
                ) : (
                    <p className="text-hud-muted">{t('editor.empty')}</p>
                )}
            </div>
            <LoreStatus
                status={status}
                slot={active ? statusSlot : null}
                actions={{ reload: actions.reload, retry: flush }}
            />
        </div>
    );
}
