'use client';

import { useMemo, useState } from 'react';

import { LogFilterBar } from './LogFilterBar';
import { LogRollbackButton } from './LogRollbackButton';
import { LogTimeline } from './LogTimeline';

import { BattleLogLoadEarlier } from '@/components/battle/log/BattleLogLoadEarlier';
import {
    useBattleRules,
    useBattleSceneChrome,
    useBattleSceneData,
} from '@/lib/hooks/battle';
import { renameLog } from '@/lib/utils/battle/log/lines';
import {
    canRollbackEntry,
    filterLog,
    type LogFilter,
    sanitizeLogEntry,
} from '@/lib/utils/battle/view';

export function BattleLog() {
    const { battle, viewer } = useBattleSceneData();

    const { log } = useBattleSceneChrome();

    const { hpLabel } = useBattleRules();

    const [filter, setFilter] = useState<LogFilter>('all');

    const { battleLog, initiativeOrder, rules } = battle;

    const entries = useMemo(
        () =>
            [...(battleLog ?? [])].reverse().map((e) =>
                renameLog(
                    sanitizeLogEntry(e, viewer, {
                        participants: initiativeOrder,
                        rules,
                    }),
                    hpLabel.logLines
                )
            ),
        [battleLog, viewer, initiativeOrder, rules, hpLabel]
    );

    const shown = useMemo(() => filterLog(entries, filter), [entries, filter]);

    return (
        <>
            <LogFilterBar value={filter} onChange={setFilter} />
            <LogTimeline
                entries={shown}
                participants={initiativeOrder}
                focus={log.focus}
                hpChange={hpLabel.logChange}
                renderActions={
                    viewer.isDM
                        ? (entry) =>
                              canRollbackEntry(battle, entry) && (
                                  <LogRollbackButton
                                      actionIndex={entry.actionIndex}
                                  />
                              )
                        : undefined
                }
            />
            <BattleLogLoadEarlier />
        </>
    );
}
