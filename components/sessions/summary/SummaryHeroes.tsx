'use client';

import { useTranslations } from 'next-intl';

import { SummaryMore, SummarySection } from './SummarySection';

import { withKeys } from '@/lib/utils/common/with-keys';
import type { SessionSummary } from '@/types/campaign/sessions';

type Heroes = SessionSummary['heroes'];

function useLogLine() {
    const tRoot = useTranslations();

    return (line: { key: string; params?: Record<string, string | number> }) =>
        tRoot(line.key as Parameters<typeof tRoot>[0], line.params);
}

export function SummaryHeroes({ heroes }: { heroes: Heroes }) {
    const t = useTranslations('session.detail');

    const logLine = useLogLine();

    if (heroes.items.length === 0) return null;

    return (
        <SummarySection title={t('sections.heroes')}>
            <ul className="flex flex-col gap-2 text-sm text-hud-ink">
                {heroes.items.map((hero) => (
                    <li key={hero.characterId}>
                        <p className="font-medium">
                            {hero.name}
                            {hero.levelUps > 0 && (
                                <span className="ml-2 text-xs font-normal text-hud-muted">
                                    {t('levelUps', { count: hero.levelUps })}
                                </span>
                            )}
                        </p>
                        {hero.logKeys.length > 0 && (
                            <ul className="text-xs text-hud-muted">
                                {withKeys(hero.logKeys, (line) =>
                                    JSON.stringify([line.key, line.params])
                                ).map(({ item: line, key }) => (
                                    <li key={key}>{logLine(line)}</li>
                                ))}
                            </ul>
                        )}
                    </li>
                ))}
                <SummaryMore count={heroes.more} />
            </ul>
        </SummarySection>
    );
}

export function SummaryLoot({ heroes }: { heroes: Heroes }) {
    const t = useTranslations('session.detail');

    const loot = heroes.items.flatMap((hero) =>
        hero.loot.map((item) => ({ hero: hero.name, ...item }))
    );

    if (loot.length === 0) return null;

    return (
        <SummarySection title={t('sections.loot')}>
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
        </SummarySection>
    );
}
