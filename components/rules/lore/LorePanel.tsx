'use client';

import { type MouseEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
} from '@/lib/hooks/campaign-lore';
import { useConfirm } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { EMPTY_DOC, isDocEmpty } from '@/lib/utils/scenario/doc';
import type {
    CampaignLore,
    LoreChapter,
    LoreTemplate,
} from '@/types/campaign/lore';

export function LorePanel({
    campaignId,
    active,
}: {
    campaignId: string;
    active: boolean;
}) {
    const lore = useCampaignLore(campaignId);

    const saving = useCampaignLoreSaving(campaignId);

    const [ready, setReady] = useState(false);

    // the draft is seeded once: not before a write left by the last editor has landed
    if (!ready && lore.data && !saving) setReady(true);

    if (lore.error && !lore.data)
        return (
            <ErrorState
                error={lore.error}
                onRetry={() => void lore.refetch()}
            />
        );

    if (!ready || !lore.data)
        return <LoadingState variant="form" count={1} />;

    return (
        <LoreDesk campaignId={campaignId} lore={lore.data} active={active} />
    );
}

function LoreDesk({
    campaignId,
    lore,
    active,
}: {
    campaignId: string;
    lore: CampaignLore;
    active: boolean;
}) {
    const t = useTranslations('ruleBook.lore');

    const confirm = useConfirm();

    const router = useRouter();

    const { values, edit, status, actions } = useCampaignLoreDraft(
        campaignId,
        lore
    );

    const { chapters } = values;

    const [selectedId, setSelectedId] = useState(chapters[0]?.id);

    const chapter =
        chapters.find((c) => c.id === selectedId) ?? chapters[0];

    const index = chapter ? chapters.indexOf(chapter) : -1;

    const { flush } = actions;

    useEffect(() => {
        if (!active) void flush();
    }, [active, flush]);

    const titleOf = ({ title, template }: LoreChapter) =>
        title.trim() || (template ? t(`templates.${template}`) : '');

    const setChapters = (next: LoreChapter[]) => edit({ chapters: next });

    const change = (id: string, patch: Partial<LoreChapter>) =>
        setChapters(
            chapters.map((c) => (c.id === id ? { ...c, ...patch } : c))
        );

    const add = (template?: LoreTemplate) => {
        const added: LoreChapter = template
            ? { id: template, template, title: '', doc: EMPTY_DOC }
            : {
                  id: crypto.randomUUID(),
                  title: t('editor.newChapter'),
                  doc: EMPTY_DOC,
              };

        setChapters([...chapters, added]);
        setSelectedId(added.id);
    };

    const move = (by: -1 | 1) => {
        const next = [...chapters];

        const [moved] = next.splice(index, 1);

        if (!moved) return;

        next.splice(index + by, 0, moved);
        setChapters(next);
    };

    const remove = async (target: LoreChapter) => {
        if (
            !isDocEmpty(target.doc) &&
            !(await confirm({
                title: t('editor.removeTitle', { title: titleOf(target) }),
                description: t('editor.removeHint'),
                confirmLabel: t('editor.remove'),
                destructive: true,
            }))
        )
            return;

        const rest = chapters.filter((c) => c.id !== target.id);

        setChapters(rest);
        setSelectedId((rest[index] ?? rest[index - 1])?.id);
    };

    const reload = async () => {
        const ok = await confirm({
            title: t('editor.reloadTitle'),
            description: t('editor.reloadHint'),
            confirmLabel: t('editor.reload'),
            destructive: true,
        });

        if (ok) await actions.reload();
    };

    const bookHref = `/campaigns/${campaignId}/rules#book-lore`;

    // the book is read on the server: it must not be opened before the text lands
    const openBook = (e: MouseEvent) => {
        if (status.state === 'saved' || status.state === 'conflict') return;

        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;

        e.preventDefault();
        void flush().then((saved) => {
            if (saved) router.push(bookHref);
        });
    };

    return (
        <div className="space-y-4">
            <OnboardingHint
                id="dm.world-lore"
                texts={{ title: t('hint.title'), body: t('hint.body') }}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-hud-muted">{t('editor.intro')}</p>
                <Button asChild variant="outline" size="sm">
                    <Link href={bookHref} onClick={openBook}>
                        <Eye aria-hidden />
                        {t('editor.playerView')}
                    </Link>
                </Button>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:grid-cols-[13rem_minmax(0,1fr)]">
                <LoreChapterList
                    chapters={chapters}
                    selectedId={chapter?.id}
                    titleOf={titleOf}
                    onSelect={setSelectedId}
                    onAdd={add}
                />
                {chapter ? (
                    <LoreChapterEditor
                        key={chapter.id}
                        campaignId={campaignId}
                        chapter={chapter}
                        title={titleOf(chapter)}
                        position={{
                            first: index === 0,
                            last: index === chapters.length - 1,
                        }}
                        actions={{
                            rename: (title) => change(chapter.id, { title }),
                            write: (doc) => change(chapter.id, { doc }),
                            move,
                            remove: () => void remove(chapter),
                        }}
                    />
                ) : (
                    <p className="text-hud-muted">{t('editor.empty')}</p>
                )}
            </div>
            {/* a lost save must be seen from anywhere in a long chapter */}
            <div
                className={cn(
                    (status.state === 'conflict' || status.state === 'error') &&
                        'sticky bottom-[var(--rail-bottom-active,0px)] z-20 rounded-lg bg-hud-page'
                )}
            >
                <DraftSaveStatus
                    status={status}
                    reload={() => void reload()}
                />
            </div>
        </div>
    );
}
