'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Swords } from 'lucide-react';

import type { SceneTabProps } from './types';

import { ErrorState, LoadingState } from '@/components/common/states';
import { HudButton } from '@/components/hud';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { battleStatusLabel } from '@/lib/utils/scenario/battle-status';
import {
    battleAction,
    battleActionKey,
    rowBattleState,
} from '@/lib/utils/scenario/play';
import type { ScenarioContent, ScenarioRow } from '@/types/campaign/scenario';

function battleRows(content: ScenarioContent) {
    const rows = new Map<string, ScenarioRow>();

    for (const row of content.sections.flatMap((s) => s.rows)) {
        if (row.battleId && !rows.has(row.battleId))
            rows.set(row.battleId, row);
    }

    return [...rows.values()];
}

function BattleCard({
    campaignId,
    row,
    play,
}: Pick<SceneTabProps, 'campaignId' | 'play'> & { row: ScenarioRow }) {
    const t = useTranslations('scenario.play');

    const tAll = useTranslator();

    const state = rowBattleState(row, play.lookup);

    const action = battleAction(state);

    if (state.kind === 'none') return null;

    const battle = state.kind === 'ready' ? state.battle : null;

    return (
        <section className="sd-panel">
            {state.kind !== 'loading' && (
                <h3 className="sd-cph">
                    <Swords className="size-4" aria-hidden />
                    <span>{battle?.name ?? t('battleMissing')}</span>
                    {battle && (
                        <span className="sd-cph-r">
                            {battleStatusLabel(tAll, battle.status)}
                        </span>
                    )}
                </h3>
            )}
            <div className="sd-cbody">
                {state.kind === 'ready' && action !== 'none' && (
                    <HudButton
                        type="button"
                        className="sd-cact"
                        disabled={play.pending}
                        onClick={() => play.runBattle(row)}
                    >
                        {t(battleActionKey(action, state.called))}
                    </HudButton>
                )}
                <Link
                    className="sd-cact"
                    href={`/campaigns/${campaignId}/battles/${row.battleId}`}
                    target="_blank"
                    rel="noopener"
                >
                    {t('toBattle')}
                </Link>
            </div>
        </section>
    );
}

export function BattleTab({ campaignId, page, play }: SceneTabProps) {
    const t = useTranslations('scenarioDesk.panel');

    const rows = battleRows(page.content);

    const pending = rows.length > 0 && !play.lookup.battles;

    return (
        <div className="sd-pane" data-pane="battle">
            {pending && play.briefs.loading && <LoadingState count={1} />}
            {pending && play.briefs.failed && (
                <ErrorState error={null} onRetry={play.briefs.retry} />
            )}
            {rows.length === 0 && (
                <section className="sd-panel">
                    <p className="sd-empty sd-cph">{t('noBattles')}</p>
                </section>
            )}
            {rows.map((row) => (
                <BattleCard
                    key={row.battleId}
                    campaignId={campaignId}
                    row={row}
                    play={play}
                />
            ))}
        </div>
    );
}
