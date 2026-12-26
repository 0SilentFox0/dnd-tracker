'use client';

import { useTranslations } from 'next-intl';

import { SummaryMore, SummarySection } from './SummarySection';

import { HudPill } from '@/components/hud/page';
import type { SessionSummary } from '@/types/campaign/sessions';

type Battle = SessionSummary['battles']['items'][number];

function BattleLosses({ battle }: { battle: Battle }) {
    const t = useTranslations('session.detail');

    const tCard = useTranslations('session.card');

    if (battle.crits <= 0 && battle.downed.length === 0) return null;

    return (
        <p className="w-full text-xs text-hud-muted">
            {[
                battle.crits > 0
                    ? t('battleCrits', { count: battle.crits })
                    : null,
                battle.downed.length > 0
                    ? `${tCard('downed')}: ${battle.downed.join(', ')}`
                    : null,
            ]
                .filter(Boolean)
                .join(' · ')}
        </p>
    );
}

export function SummaryBattles({
    battles,
}: {
    battles: SessionSummary['battles'];
}) {
    const t = useTranslations('session.detail');

    if (battles.items.length === 0) return null;

    return (
        <SummarySection title={t('sections.battles')}>
            <ul className="flex flex-col gap-1 text-sm text-hud-ink">
                {battles.items.map((battle) => (
                    <li
                        key={battle.id}
                        className="flex flex-wrap items-center gap-2"
                    >
                        <span className="min-w-0 flex-1 truncate">
                            {battle.name}
                        </span>
                        <HudPill
                            tone={
                                battle.outcome === 'defeat' ? 'danger' : 'meta'
                            }
                        >
                            {t(`outcome.${battle.outcome}`)}
                        </HudPill>
                        <span className="text-xs text-hud-muted">
                            {t('battleLine', { rounds: battle.rounds })}
                        </span>
                        <BattleLosses battle={battle} />
                    </li>
                ))}
                <SummaryMore count={battles.more} />
            </ul>
        </SummarySection>
    );
}
