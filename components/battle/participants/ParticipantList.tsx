'use client';

import { memo, useMemo } from 'react';

import { ParticipantRow } from './ParticipantRow';
import { ReserveParticipantRow } from './ReserveParticipantRow';

import {
    useSystemBattleUi,
    useSystemFx,
} from '@/components/battle/use-system-battle-ui';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    useBattleRules,
    useBattleSceneData,
    useFxImpacts,
    useModeMarked,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { offTurnActionsOf } from '@/lib/utils/battle/actions/access';
import {
    canSeeExactStats,
    NO_EFFECTS,
    shownScales,
} from '@/lib/utils/battle/view';

export const ParticipantList = memo(function ParticipantList({
    side,
    className,
}: {
    side: ParticipantSide;
    className?: string;
}) {
    const {
        roster: { allies, enemies, reserve },
        battle,
        viewer,
        turn: { current },
        clickParticipant,
        effects,
    } = useBattleSceneData();

    const { hpLabel } = useBattleRules();

    const { defense, badges } = useSystemBattleUi();

    const impactFor = useFxImpacts(useSystemFx());

    const isMarked = useModeMarked();

    const text = useText();

    const list = side === ParticipantSide.ALLY ? allies : enemies;

    const reserved = reserve.filter((p) => p.basicInfo.side === side);

    const { initiativeOrder: order, battleLog, knowledge, rules } = battle;

    const offTurn = offTurnActionsOf(rules);

    const rows = useMemo(
        () =>
            list.map((p) => {
                const exact = canSeeExactStats(p, viewer);

                const acText =
                    defense?.(p, {
                        order,
                        log: battleLog ?? [],
                        knowledge,
                        exact,
                    }) ?? null;

                const pool = offTurn.badge(p);

                return {
                    participant: p,
                    exact,
                    acText,
                    poolText: pool && text(pool),
                    scaleStates: shownScales(p, order),
                };
            }),
        [list, viewer, order, battleLog, knowledge, defense, offTurn, text]
    );

    return (
        <div className={cn('px-4', className)}>
            {rows.map(
                ({ participant, exact, acText, poolText, scaleStates }) => (
                    <ParticipantRow
                        key={participant.basicInfo.id}
                        participant={participant}
                        effects={
                            effects.get(participant.basicInfo.id) ?? NO_EFFECTS
                        }
                        view={{
                            exact,
                            acText,
                            poolText,
                            hpLabel,
                            current:
                                current?.basicInfo.id ===
                                participant.basicInfo.id,
                            marked: isMarked(participant.basicInfo.id),
                        }}
                        impact={impactFor(participant.basicInfo.id)}
                        onSelect={clickParticipant}
                        badges={badges}
                        scales={
                            rules.scales && {
                                list: rules.scales.list,
                                states: scaleStates,
                            }
                        }
                    />
                )
            )}
            {reserved.map((p) => (
                <ReserveParticipantRow key={p.basicInfo.id} participant={p} />
            ))}
        </div>
    );
});
