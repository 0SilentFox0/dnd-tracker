'use client';

import { useState } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronLeft } from 'lucide-react';

import { useRulesSection } from '../useRulesSection';
import { useRulesBuilder } from './builder-context';
import { EffectsPanel, useEffectRows } from './EffectsPanel';
import { RULES_PAGE_CLASS } from './frame';
import { GROUP_ICONS, subgroupIcon } from './group-icons';
import { ChangesOverview, RulesSaveActions } from './RulesSaveBar';
import { SubgroupPanel } from './SubgroupPanel';

import { LoadingState } from '@/components/common/states';
import { ART_FRAME_CLASS, ART_TITLE_CLASS } from '@/components/hud/art-card-classes';
import { HudPage } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { useSaveStatus } from '@/lib/hooks/common';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';
import { ruleSystemLabelKey } from '@/lib/i18n/scopes/system-scope';
import { cn } from '@/lib/utils';
import type { SubgroupView } from '@/lib/utils/rules/builder/group-view';
import type { RulesGroup } from '@/lib/utils/rules/builder/groups';
import { LORE_KEY } from '@/lib/utils/rules/builder/lore-entry';

const LorePanel = onDemand<{
    campaignId: string;
    active: boolean;
    statusSlot: HTMLElement | null;
}>(
    ['ruleBook', 'richPage', 'scenario'],
    () => import('../lore/LorePanel').then((m) => m.LorePanel),
    <LoadingState variant="form" count={1} />
);

function SubgroupMenu({
    group,
    subgroups,
    current,
    onSelect,
}: {
    group: RulesGroup;
    subgroups: SubgroupView[];
    current: string | undefined;
    onSelect: (id: string) => void;
}) {
    const t = useTranslations('rulesBuilder');

    const { dirty, labelOf } = useRulesBuilder();

    return (
        <nav
            aria-label={t('builder.menu')}
            className={cn(ART_FRAME_CLASS, 'flex flex-col gap-0.5 p-2')}
        >
            {subgroups.map((sub) => {
                const isActive = sub.id === current;

                const changed = sub.sectionKeys.some((key) => dirty.has(key));

                const Icon = subgroupIcon(sub.id, group);

                return (
                    <Button
                        key={sub.id}
                        type="button"
                        variant="ghost"
                        aria-current={isActive ? 'true' : undefined}
                        onClick={() => onSelect(sub.id)}
                        className={cn(
                            'justify-start gap-3 rounded-lg border border-transparent px-3 text-left text-lg text-hud-muted',
                            isActive &&
                                'border-hud-accent/45 bg-hud-accent/10 text-hud-ink'
                        )}
                    >
                        <Icon
                            aria-hidden
                            className={cn(
                                'size-4',
                                isActive && 'text-hud-accent-fg'
                            )}
                        />
                        <span className="min-w-0 flex-1 truncate">
                            {labelOf(sub.sectionKeys[0] ?? sub.id)}
                        </span>
                        {changed && (
                            <span
                                role="img"
                                aria-label={t('page.changed')}
                                className="size-2 shrink-0 rounded-full bg-hud-accent"
                            />
                        )}
                    </Button>
                );
            })}
        </nav>
    );
}

function RuleSystemCard() {
    const t = useTranslations('rulesBuilder');

    const tTerms = useTranslator('gameTerms');

    const { form, hrefOf } = useRulesBuilder();

    return (
        <div className={cn(ART_FRAME_CLASS, 'space-y-1 p-3')}>
            <p className="text-sm text-hud-muted">{t('builder.ruleSystem')}</p>
            <div className="flex flex-wrap items-end justify-between gap-2">
                <span className="min-w-0 text-base text-hud-ink">
                    {tTerms(ruleSystemLabelKey(form.data.system.key))}
                </span>
                <Button asChild variant="outline" size="sm">
                    <Link href={hrefOf('advanced', 'system')}>
                        {t('builder.change')}
                    </Link>
                </Button>
            </div>
        </div>
    );
}

function GroupHeader({
    group,
    loreShown,
    onStatusSlot,
}: {
    group: RulesGroup;
    /** The lore saves by itself: its status takes the place of the buttons */
    loreShown: boolean;
    onStatusSlot: (el: HTMLElement | null) => void;
}) {
    const t = useTranslations('rulesBuilder');

    const { campaignId, rules } = useRulesBuilder();

    const Icon = GROUP_ICONS[group];

    const saveStatus = useSaveStatus();

    return (
        <header className="space-y-3">
            <nav
                aria-label={t('page.title')}
                className="flex items-center gap-1.5 text-base text-hud-muted"
            >
                <ChevronLeft aria-hidden className="size-4" />
                <Link
                    href={`/campaigns/${campaignId}/dm/rules`}
                    className="hover:text-hud-ink"
                >
                    {t('page.title')}
                </Link>
                <span aria-hidden>›</span>
                <span aria-current="page" className="text-hud-ink">
                    {t(`groups.${group}`)}
                </span>
            </nav>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-center gap-4">
                    <Icon
                        aria-hidden
                        strokeWidth={1.25}
                        className="size-14 shrink-0 text-hud-accent-fg"
                    />
                    <div className="min-w-0">
                        <h1 className={cn(ART_TITLE_CLASS, 'text-4xl')}>
                            {t(`groups.${group}`)}
                        </h1>
                        <p className="mt-1 text-lg text-hud-muted">
                            {t(`groups.${group}Hint`)}
                        </p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
                    {loreShown && <div ref={onStatusSlot} />}
                    {/* unsaved rules of other sections must stay savable */}
                    {(!loreShown ||
                        rules.isDirty ||
                        saveStatus.status !== 'idle') && (
                        <RulesSaveActions status saveStatus={saveStatus} />
                    )}
                </div>
            </div>
        </header>
    );
}

export function RuleGroupPage({ group }: { group: RulesGroup }) {
    const tc = useTranslations('common');

    const { campaignId, views } = useRulesBuilder();

    const view = views.find((v) => v.group === group);

    const subgroups = view?.subgroups ?? [];

    const { section, setSection } = useRulesSection(
        subgroups.map((sub) => sub.id)
    );

    const current = subgroups.find((sub) => sub.id === section) ?? subgroups[0];

    const effects = useEffectRows(current?.sectionKeys ?? []);

    const loreShown = current?.id === LORE_KEY;

    const [loreOpened, setLoreOpened] = useState(false);

    const [statusSlot, setStatusSlot] = useState<HTMLElement | null>(null);

    if (loreShown && !loreOpened) setLoreOpened(true);

    if (!view) notFound();

    const picked = section !== null;

    return (
        <HudPage width="wide" className={RULES_PAGE_CLASS}>
            <GroupHeader
                group={group}
                loreShown={loreShown}
                onStatusSlot={setStatusSlot}
            />
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[14rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)_20rem]">
                <div
                    className={cn(
                        'space-y-4 lg:sticky lg:top-[calc(var(--shell-header-h)+16px)] lg:row-span-2',
                        picked && 'max-lg:hidden'
                    )}
                >
                    <SubgroupMenu
                        group={group}
                        subgroups={subgroups}
                        current={current?.id}
                        onSelect={setSection}
                    />
                    {group !== 'advanced' && <RuleSystemCard />}
                    <ChangesOverview />
                </div>
                <div
                    className={cn(
                        ART_FRAME_CLASS,
                        'rules-panel min-w-0 p-4 sm:p-5',
                        effects.length === 0 && 'xl:col-span-2',
                        !picked && 'max-lg:hidden'
                    )}
                >
                    {picked && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="mb-2 lg:hidden"
                            onClick={() => setSection(null)}
                        >
                            {`‹ ${tc('actions.back')}`}
                        </Button>
                    )}
                    {/* hidden, not unmounted: unsaved and conflicting text stays */}
                    {loreOpened && (
                        <div hidden={!loreShown}>
                            <LorePanel
                                campaignId={campaignId}
                                active={loreShown}
                                statusSlot={statusSlot}
                            />
                        </div>
                    )}
                    {current && !loreShown && (
                        <SubgroupPanel
                            key={current.id}
                            sectionKeys={current.sectionKeys}
                        />
                    )}
                </div>
                {effects.length > 0 && (
                    <EffectsPanel
                        sections={effects}
                        className={cn(
                            'lg:col-start-2 xl:sticky xl:top-[calc(var(--shell-header-h)+16px)] xl:col-start-3 xl:row-start-1',
                            !picked && 'max-lg:hidden'
                        )}
                    />
                )}
            </div>
        </HudPage>
    );
}
