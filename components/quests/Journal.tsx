'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus, ScrollText } from 'lucide-react';

import { JournalSpread } from './JournalSpread';
import { QuestEditor } from './QuestEditor';
import { QuestTabs } from './QuestTabs';

import { EmptyState, ErrorState, QueryState } from '@/components/common/states';
import {
    HudPage,
    HudPageHeader,
} from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { useLastDefined, useSearch } from '@/lib/hooks/common';
import { useQuestActions, useQuests } from '@/lib/hooks/quests';
import { pickQuest } from '@/lib/utils/quests/pick-quest';
import type { QuestView } from '@/types/quests';

const fieldsOf = (q: QuestView) => [
    q.title,
    q.description,
    q.marker?.name ?? '',
];

function JournalBook({
    items,
    campaignId,
    isDM,
    entry,
}: {
    items: QuestView[];
    campaignId: string;
    isDM: boolean;
    entry: { quest?: string; create?: string };
}) {
    const t = useTranslations('quests');

    const [tab, setTab] = useState('active');

    const [selected, setSelected] = useState<string | null>(
        entry.quest ?? null
    );

    const [editing, setEditing] = useState<QuestView | 'new' | null>(
        isDM && entry.create === '1' ? 'new' : null
    );

    const shownEditing = useLastDefined(editing);

    const actions = useQuestActions(campaignId);

    const actionError =
        actions.track.error ??
        actions.setStatus.error ??
        actions.setObjectiveStatus.error;

    const search = useSearch(items, fieldsOf);

    const matchesTab = (q: QuestView, value: string) =>
        value === 'all' ||
        (value === 'tracked' ? q.tracked : q.status === value);

    const filtered = search.items.filter((q) => matchesTab(q, tab));

    const quest = pickQuest(filtered, selected);

    return (
        <>
            <HudPageHeader
                title={t('title')}
                actions={
                    isDM && (
                        <Button
                            onClick={() => setEditing('new')}
                            className="gap-2"
                        >
                            <Plus className="size-4" />
                            {t('new')}
                        </Button>
                    )
                }
            />
            <QuestTabs
                tab={{ value: tab, set: setTab }}
                count={(key) => items.filter((q) => matchesTab(q, key)).length}
            />
            {actionError && <ErrorState error={actionError} />}
            {!items.length ? (
                <EmptyState
                    icon={ScrollText}
                    title={t(isDM ? 'empty' : 'emptyPlayer')}
                    description={t(isDM ? 'emptyHint' : 'emptyPlayerHint')}
                    action={
                        isDM ? (
                            <Button onClick={() => setEditing('new')}>
                                <Plus className="size-4" />
                                {t('new')}
                            </Button>
                        ) : undefined
                    }
                />
            ) : (
                <JournalSpread
                    campaignId={campaignId}
                    isDM={isDM}
                    quests={{ items: filtered, open: quest }}
                    search={search.query}
                    actions={{
                        select: setSelected,
                        edit: setEditing,
                        quest: actions,
                    }}
                />
            )}
            <p className="text-xs text-hud-muted">{t('help')}</p>
            <Presence show={!!editing}>
                {(open) =>
                    shownEditing && (
                        <QuestEditor
                            campaignId={campaignId}
                            quest={
                                shownEditing === 'new'
                                    ? undefined
                                    : shownEditing
                            }
                            open={open}
                            onClose={() => setEditing(null)}
                        />
                    )
                }
            </Presence>
        </>
    );
}

export function Journal({
    campaignId,
    isDM,
    entry,
}: {
    campaignId: string;
    isDM: boolean;
    entry: { quest?: string; create?: string };
}) {
    const query = useQuests(campaignId);

    return (
        <HudPage className="hud-wide [&_nav]:flex-wrap [&_nav_button]:min-h-10">
            <QueryState query={query}>
                {(data) => (
                    <JournalBook
                        items={data.items}
                        campaignId={campaignId}
                        isDM={isDM}
                        entry={entry}
                    />
                )}
            </QueryState>
        </HudPage>
    );
}
