'use client';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { useRulesSection } from '../useRulesSection';
import { useRulesBuilder } from './builder-context';
import { GROUP_ICONS } from './group-icons';
import { RuleGroupArt } from './RuleGroupArt';
import { SubgroupPanel } from './SubgroupPanel';

import { HudPage } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { RulesGroup } from '@/lib/utils/rules/groups';

export function RuleGroupPage({ group }: { group: RulesGroup }) {
    const t = useTranslations('rules');

    const tc = useTranslations('common');

    const { campaignId, views, dirty, labelOf } = useRulesBuilder();

    const view = views.find((v) => v.group === group);

    const subgroups = view?.subgroups ?? [];

    const { section, setSection } = useRulesSection(
        subgroups.map((sub) => sub.id)
    );

    if (!view) notFound();

    const current = subgroups.find((sub) => sub.id === section) ?? subgroups[0];

    const Icon = GROUP_ICONS[group];

    return (
        <HudPage width="page">
            <nav
                aria-label={t('page.title')}
                className="flex items-center gap-2 text-sm text-hud-muted"
            >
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
            <RuleGroupArt group={group} variant="banner" className="rounded-xl">
                <h1 className="hud-sc relative flex items-center gap-3 p-5 text-3xl text-hud-ink sm:p-6">
                    <Icon aria-hidden className="size-8" />
                    {t(`groups.${group}`)}
                </h1>
            </RuleGroupArt>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
                <nav
                    aria-label={t('builder.menu')}
                    className={cn(
                        'flex flex-col gap-0.5 lg:sticky lg:top-[calc(var(--shell-header-h)+16px)] lg:self-start',
                        section !== null && 'max-lg:hidden'
                    )}
                >
                    {subgroups.map((sub) => {
                        const isActive = sub.id === current?.id;

                        const changed = sub.sectionKeys.some((key) =>
                            dirty.has(key)
                        );

                        return (
                            <Button
                                key={sub.id}
                                type="button"
                                variant="ghost"
                                aria-current={isActive ? 'true' : undefined}
                                onClick={() => setSection(sub.id)}
                                className={cn(
                                    'hud-sc justify-between rounded-lg px-3 text-left text-base text-hud-muted',
                                    isActive &&
                                        'text-hud-ink shadow-[inset_2px_0_0_var(--hud-accent)]'
                                )}
                            >
                                {labelOf(sub.sectionKeys[0] ?? sub.id)}
                                {changed && (
                                    <span
                                        role="img"
                                        aria-label={t('page.changed')}
                                        className="size-2 rounded-full bg-hud-accent"
                                    />
                                )}
                            </Button>
                        );
                    })}
                </nav>
                <div
                    className={cn(
                        'min-w-0',
                        section === null && 'max-lg:hidden'
                    )}
                >
                    {section !== null && (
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
                    {current && (
                        <SubgroupPanel
                            key={current.id}
                            sectionKeys={current.sectionKeys}
                        />
                    )}
                </div>
            </div>
        </HudPage>
    );
}
