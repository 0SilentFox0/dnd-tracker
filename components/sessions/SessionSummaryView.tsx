'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { HudPanel, HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import type { Capped, SessionDetail } from '@/types/sessions';

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <HudPanel as="section" className="flex flex-col gap-2">
            <h2 className="hud-sc text-sm tracking-[.06em] text-hud-ink">
                {title}
            </h2>
            {children}
        </HudPanel>
    );
}

function More({ count }: { count: number }) {
    const t = useTranslations('session.detail');

    return count > 0 ? (
        <li className="text-xs text-hud-muted">{t('more', { count })}</li>
    ) : null;
}

/** Stable keys for lists without ids: the content, numbered only when it repeats. */
function withKeys<T>(list: readonly T[], keyOf: (item: T) => string) {
    const seen = new Map<string, number>();

    return list.map((item) => {
        const base = keyOf(item);

        const n = seen.get(base) ?? 0;

        seen.set(base, n + 1);

        return { item, key: n ? `${base}#${n}` : base };
    });
}

function useLogLine() {
    const tRoot = useTranslations();

    return (line: { key: string; params?: Record<string, string | number> }) =>
        tRoot(line.key as Parameters<typeof tRoot>[0], line.params);
}

const hasItems = <T,>(list: Capped<T>) => list.items.length > 0;

export function SessionSummaryView({
    detail,
    retell,
}: {
    detail: SessionDetail;
    retell?: { run: () => void; pending: boolean };
}) {
    const t = useTranslations('session.detail');

    const tCard = useTranslations('session.card');

    const logLine = useLogLine();

    const { summary } = detail;

    if (!summary) {
        return <p className="text-sm text-hud-muted">{t('unavailable')}</p>;
    }

    const { headline } = summary;

    const stats = [
        ['battles', headline.battles],
        ['victories', headline.victories],
        ['downed', headline.downed],
        ['crits', headline.crits],
        ['levelUps', headline.levelUps],
        ['quests', headline.questsCompleted],
    ] as const;

    const loot = summary.heroes.items.flatMap((hero) =>
        hero.loot.map((item) => ({ hero: hero.name, ...item }))
    );

    return (
        <div className="flex flex-col gap-4">
            <HudPanel as="section">
                <dl className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                    {stats.map(([key, value]) => (
                        <div key={key} className="flex flex-col">
                            <dt className="text-xs text-hud-muted">
                                {tCard(key)}
                            </dt>
                            <dd className="text-base font-medium text-hud-ink tabular-nums">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>
            </HudPanel>

            {summary.battles.items.length > 0 && (
                <Section title={t('sections.battles')}>
                    <ul className="flex flex-col gap-1 text-sm text-hud-ink">
                        {summary.battles.items.map((battle) => (
                            <li
                                key={battle.id}
                                className="flex flex-wrap items-center gap-2"
                            >
                                <span className="min-w-0 flex-1 truncate">
                                    {battle.name}
                                </span>
                                <HudPill
                                    tone={
                                        battle.outcome === 'defeat'
                                            ? 'danger'
                                            : 'meta'
                                    }
                                >
                                    {t(`outcome.${battle.outcome}`)}
                                </HudPill>
                                <span className="text-xs text-hud-muted">
                                    {t('battleLine', { rounds: battle.rounds })}
                                </span>
                                {(battle.crits > 0 ||
                                    battle.downed.length > 0) && (
                                    <p className="w-full text-xs text-hud-muted">
                                        {[
                                            battle.crits > 0
                                                ? t('battleCrits', {
                                                      count: battle.crits,
                                                  })
                                                : null,
                                            battle.downed.length > 0
                                                ? `${tCard('downed')}: ${battle.downed.join(', ')}`
                                                : null,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </p>
                                )}
                            </li>
                        ))}
                        <More count={summary.battles.more} />
                    </ul>
                </Section>
            )}

            {hasItems(summary.heroes) && (
                <Section title={t('sections.heroes')}>
                    <ul className="flex flex-col gap-2 text-sm text-hud-ink">
                        {summary.heroes.items.map((hero) => (
                            <li key={hero.characterId}>
                                <p className="font-medium">
                                    {hero.name}
                                    {hero.levelUps > 0 && (
                                        <span className="ml-2 text-xs font-normal text-hud-muted">
                                            {t('levelUps', {
                                                count: hero.levelUps,
                                            })}
                                        </span>
                                    )}
                                </p>
                                {hero.logKeys.length > 0 && (
                                    <ul className="text-xs text-hud-muted">
                                        {withKeys(hero.logKeys, (line) =>
                                            JSON.stringify([
                                                line.key,
                                                line.params,
                                            ])
                                        ).map(({ item: line, key }) => (
                                            <li key={key}>{logLine(line)}</li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                        <More count={summary.heroes.more} />
                    </ul>
                </Section>
            )}

            {loot.length > 0 && (
                <Section title={t('sections.loot')}>
                    <ul className="flex flex-col gap-1 text-sm text-hud-ink">
                        {withKeys(
                            loot,
                            (item) => `${item.hero}|${item.name}|${item.qty}`
                        ).map(({ item, key }) => (
                            <li key={key}>
                                {item.name}
                                {item.qty > 1 && ` ×${item.qty}`}
                                <span className="text-xs text-hud-muted">
                                    {` · ${item.hero}`}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Section>
            )}

            {(summary.travel.legs > 0 || summary.travel.rests > 0) && (
                <Section title={t('sections.travel')}>
                    <p className="text-sm text-hud-ink">
                        {t('legs', { count: summary.travel.legs })} ·{' '}
                        {t('rests', { count: summary.travel.rests })}
                    </p>
                    {summary.travel.places.length > 0 && (
                        <p className="text-xs text-hud-muted">
                            {summary.travel.places.join(' → ')}
                        </p>
                    )}
                </Section>
            )}

            {hasItems(summary.quests) && (
                <Section title={t('sections.quests')}>
                    <ul className="flex flex-col gap-2 text-sm text-hud-ink">
                        {summary.quests.items.map((quest) => (
                            <li key={quest.id}>
                                <p className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium">
                                        {quest.title}
                                    </span>
                                    <HudPill tone="meta">
                                        {quest.completed
                                            ? t('questCompleted')
                                            : t('questProgress')}
                                    </HudPill>
                                    {quest.dmOnly && (
                                        <HudPill tone="danger">
                                            {t('dmOnly')}
                                        </HudPill>
                                    )}
                                </p>
                                {quest.objectivesDone.length > 0 && (
                                    <ul className="text-xs text-hud-muted">
                                        {quest.objectivesDone.map((o) => (
                                            <li key={o.title}>
                                                {o.title}
                                                {o.dmOnly &&
                                                    !quest.dmOnly &&
                                                    ` (${t('dmOnly')})`}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </li>
                        ))}
                        <More count={summary.quests.more} />
                    </ul>
                </Section>
            )}

            {hasItems(summary.scenes) && (
                <Section title={t('sections.scenes')}>
                    <ul className="flex flex-col gap-1 text-sm text-hud-ink">
                        {summary.scenes.items.map((scene) => (
                            <li key={scene.id}>
                                <span className="font-medium">
                                    {scene.title}
                                </span>
                                {scene.chapters.length > 0 && (
                                    <span className="text-xs text-hud-muted">
                                        {` · ${scene.chapters.join(', ')}`}
                                    </span>
                                )}
                            </li>
                        ))}
                        <More count={summary.scenes.more} />
                    </ul>
                </Section>
            )}

            {(summary.ai || retell) && (
                <Section title={t('sections.ai')}>
                    {summary.ai && (
                        <p className="text-sm leading-relaxed whitespace-pre-line text-hud-bone">
                            {summary.ai.text}
                        </p>
                    )}
                    {retell && (
                        <div>
                            <Button
                                variant="outline"
                                disabled={retell.pending}
                                onClick={retell.run}
                            >
                                {retell.pending ? t('retelling') : t('retell')}
                            </Button>
                        </div>
                    )}
                </Section>
            )}
        </div>
    );
}
