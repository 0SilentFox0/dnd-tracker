'use client';
import { useTranslations } from 'next-intl';

import { QuestListItem } from './QuestListItem';

import { SearchInput } from '@/components/common/fields/SearchInput';
import type { QuestView } from '@/types/campaign/quests';

export function QuestSidebar({
    search,
    quests,
    selection,
}: {
    search: { value: string; set: (value: string) => void };
    quests: QuestView[];
    selection: { id?: string; set: (id: string) => void };
}) {
    const t = useTranslations('quests');

    return (
        <aside className="space-y-5 border-b border-hud-line p-3 lg:border-r lg:border-b-0">
            <SearchInput
                value={search.value}
                onChange={search.set}
                label={t('search')}
                placeholder={t('search')}
                className="[&_input]:min-h-10"
            />
            {(['main', 'side'] as const).map((kind) => {
                const group = quests.filter((q) => q.kind === kind);

                return (
                    group.length > 0 && (
                        <section key={kind} className="space-y-2">
                            <h2 className="hud-sc flex justify-between px-2 text-xs tracking-widest text-hud-ink">
                                {t(kind)}
                                <span className="text-hud-muted">
                                    {group.length}
                                </span>
                            </h2>
                            {group.map((q) => (
                                <QuestListItem
                                    key={q.id}
                                    quest={q}
                                    selected={selection.id === q.id}
                                    onSelect={() => selection.set(q.id)}
                                />
                            ))}
                        </section>
                    )
                );
            })}
            {!quests.length && (
                <p className="p-3 text-sm text-hud-muted">{t('noResults')}</p>
            )}
        </aside>
    );
}
