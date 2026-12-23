'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneStatus,
} from '@/lib/hooks/battle';
import { reopenPlanItems } from '@/lib/hooks/battles';

export function AwaitingDmDialog() {
    const t = useTranslations('battleDm');

    const { awaiting, roster, viewer, battle } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending } = useBattleSceneStatus();

    const { dialogs } = useBattleSceneChrome();

    if (!viewer.isDM || !awaiting) return null;

    const side =
        awaiting === 'victory' ? ParticipantSide.ENEMY : ParticipantSide.ALLY;

    const waiting = roster.reserve.filter((p) => p.basicInfo.side === side);

    const busy = pending.has('reveal') || pending.has('complete');

    const planOnly = waiting.length === 0 && battle.planHold;

    const victory = awaiting === 'victory';

    return (
        <Presence show={dialogs.awaitingDm.open}>
            {(open) => (
                <ResponsiveDialog
                    open={open}
                    onOpenChange={() => dialogs.awaitingDm.setOpen(false)}
                    size="sm"
                    hud
                    title={
                        planOnly
                            ? t('awaiting.titlePlan')
                            : victory
                              ? t('awaiting.titleVictory')
                              : t('awaiting.titleDefeat')
                    }
                    description={
                        planOnly
                            ? t('awaiting.planHold')
                            : victory
                              ? t('awaiting.descriptionVictory')
                              : t('awaiting.descriptionDefeat')
                    }
                    footer={
                        <>
                            <Button
                                variant="outline"
                                disabled={busy}
                                onClick={() =>
                                    actions.complete.mutate({
                                        result: awaiting,
                                    })
                                }
                            >
                                {t('completeBattle')}
                            </Button>
                            {battle.planHold && (
                                <Button
                                    variant="outline"
                                    onClick={() => {
                                        reopenPlanItems(battle.id);
                                        dialogs.awaitingDm.setOpen(false);
                                    }}
                                >
                                    {t('awaiting.resolvePlan')}
                                </Button>
                            )}
                            {waiting.length > 0 && (
                                <Button
                                    disabled={busy}
                                    onClick={() =>
                                        actions.reveal.mutate({
                                            participantIds: waiting.map(
                                                (p) => p.basicInfo.id
                                            ),
                                        })
                                    }
                                >
                                    {t('awaiting.revealAll')}
                                </Button>
                            )}
                        </>
                    }
                >
                    <ul className="space-y-1 py-2 text-sm">
                        {waiting.map((p) => (
                            <li key={p.basicInfo.id}>{p.basicInfo.name}</li>
                        ))}
                    </ul>
                    {battle.planHold && !planOnly && (
                        <p className="text-sm text-hud-muted">
                            {t('awaiting.planHold')}
                        </p>
                    )}
                </ResponsiveDialog>
            )}
        </Presence>
    );
}
