'use client';

import { useState } from 'react';

import { InitiativeOrderDialog } from './dialogs/InitiativeOrderDialog';
import { DmConditionsDialog } from './DmConditionsDialog';
import { DmPlanDialog } from './DmPlanDialog';

import { AddParticipantDialog } from '@/components/battle/dm/dialogs/AddParticipantDialog';
import { AwaitingDmDialog } from '@/components/battle/dm/dialogs/AwaitingDmDialog';
import { DmCasterPickerDialog } from '@/components/battle/dm/dialogs/DmCasterPickerDialog';
import { usePublishDmRow } from '@/components/battle/dm/tools/dm-row-store';
import {
    DmToolsDrawer,
    type DmToolsDrawerProps,
} from '@/components/battle/dm/tools/DmToolsDrawer';
import { ParticipantToolDialog } from '@/components/battle/dm/tools/ParticipantToolDialog';
import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { SpellBook } from '@/components/battle/wizards/SpellBook';
import { BattleStatus } from '@/lib/constants/battle';
import {
    useBattlePageDialogs,
    useBattleSceneActions,
    useBattleSceneChrome,
    useBattleSceneData,
    useBattleSceneStatus,
    useDmCaster,
    useDmParticipantActions,
    useModeDmPlace,
    useSpellBook,
} from '@/lib/hooks/battle';

type DmPanelProps = Pick<
    DmToolsDrawerProps,
    'phone' | 'covered' | 'onComplete' | 'previewHost'
>;

export function DmPanel(drawerProps: DmPanelProps) {
    const { battle, campaignId } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending, failed } = useBattleSceneStatus();

    const {
        dialogs: { awaitingDm },
    } = useBattleSceneChrome();

    const dialogs = useBattlePageDialogs();

    const [pickCaster, setPickCaster] = useState(false);

    const [planOpen, setPlanOpen] = useState(false);

    const { caster, select } = useDmCaster();

    const book = useSpellBook(caster, { allSpells: true });

    const onPlace = useModeDmPlace(battle.map);

    const dm = useDmParticipantActions();

    usePublishDmRow(dm.row);

    const { initiative } = dm;

    return (
        <>
            {battle.status !== BattleStatus.PREPARED && (
                <DmToolsDrawer
                    {...drawerProps}
                    dm={dm}
                    dialogs={dialogs}
                    onOpen={{
                        castSpell: () => setPickCaster(true),
                        plan: () => setPlanOpen(true),
                    }}
                />
            )}
            <DmConditionsDialog dm={dm} participants={battle.initiativeOrder} />
            <DialogBoundary
                open={!!initiative.orderTarget}
                onClose={initiative.closeOrder}
            >
                <InitiativeOrderDialog
                    participants={initiative.orderTarget}
                    onClose={initiative.closeOrder}
                    onSubmit={initiative.submitOrder}
                    isPending={initiative.isReordering}
                />
            </DialogBoundary>
            <ParticipantToolDialog dialog={dm.toolDialog} />
            <DialogBoundary
                open={dialogs.addParticipant.open}
                onClose={() => dialogs.addParticipant.setOpen(false)}
            >
                <AddParticipantDialog
                    open={dialogs.addParticipant.open}
                    onOpenChange={dialogs.addParticipant.setOpen}
                    campaignId={campaignId}
                    status={{
                        isPending: pending.has('addParticipant'),
                        isError: failed.has('addParticipant'),
                    }}
                    onAdd={(data) =>
                        actions.addParticipant.mutate(data, {
                            onSuccess: () =>
                                dialogs.addParticipant.setOpen(false),
                        })
                    }
                    onPlace={onPlace}
                    battle={{
                        defaultReserved: dialogs.addParticipant.defaultReserved,
                        inBattle: [
                            ...battle.initiativeOrder,
                            ...(battle.pendingSummons ?? []),
                        ],
                    }}
                />
            </DialogBoundary>
            <DialogBoundary
                open={pickCaster}
                onClose={() => setPickCaster(false)}
            >
                <DmCasterPickerDialog
                    open={pickCaster}
                    onOpenChange={setPickCaster}
                    participants={battle.initiativeOrder}
                    onSelectCaster={(p) => {
                        select(p);
                        setPickCaster(false);
                        book.actions.open(undefined, p);
                    }}
                />
            </DialogBoundary>
            <DmPlanDialog
                open={planOpen}
                onOpenChange={setPlanOpen}
                onAddToReserve={dialogs.addParticipant.showReserved}
            />
            <DialogBoundary
                open={awaitingDm.open}
                onClose={() => awaitingDm.setOpen(false)}
            >
                <AwaitingDmDialog />
            </DialogBoundary>
            <DialogBoundary
                open={book.state.step !== 'closed'}
                onClose={book.actions.close}
            >
                <SpellBook book={book} />
            </DialogBoundary>
        </>
    );
}
