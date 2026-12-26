'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

import { InitiativeOrderDialog } from './dialogs/InitiativeOrderDialog';
import { DmConditionsDialog } from './DmConditionsDialog';

import { AddParticipantDialog } from '@/components/battle/dm/dialogs/AddParticipantDialog';
import { AwaitingDmDialog } from '@/components/battle/dm/dialogs/AwaitingDmDialog';
import { DmCasterPickerDialog } from '@/components/battle/dm/dialogs/DmCasterPickerDialog';
import { usePublishDmRow } from '@/components/battle/dm/tools/dm-row-store';
import {
    DmToolsDrawer,
    type DmToolsDrawerProps,
} from '@/components/battle/dm/tools/DmToolsDrawer';
import { ParticipantToolDialog } from '@/components/battle/dm/tools/ParticipantToolDialog';
import { BattlePlanEditor } from '@/components/battle/plan/BattlePlanEditor';
import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { SpellBook } from '@/components/battle/wizards/SpellBook';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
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
import type { LeaveRef } from '@/lib/hooks/battles';

type DmPanelProps = Pick<
    DmToolsDrawerProps,
    'phone' | 'covered' | 'onComplete' | 'previewHost'
>;

export function DmPanel(drawerProps: DmPanelProps) {
    const t = useTranslations('battleDm');

    const { battle, campaignId } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const { pending, failed } = useBattleSceneStatus();

    const {
        dialogs: { awaitingDm },
    } = useBattleSceneChrome();

    const dialogs = useBattlePageDialogs();

    const [pickCaster, setPickCaster] = useState(false);

    const [planOpen, setPlanOpen] = useState(false);

    const planLeave: LeaveRef = useRef(null);

    const closePlan = async (then?: () => void) => {
        if (!((await planLeave.current?.()) ?? true)) return;

        setPlanOpen(false);
        then?.();
    };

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
                            onSuccess: () => dialogs.addParticipant.setOpen(false),
                        })
                    }
                    onPlace={onPlace}
                    defaultReserved={dialogs.addParticipant.defaultReserved}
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
            <DialogBoundary open={planOpen} onClose={() => setPlanOpen(false)}>
                <ResponsiveDialog
                    open={planOpen}
                    onOpenChange={(open) =>
                        open ? setPlanOpen(true) : void closePlan()
                    }
                    hud
                    size="lg"
                    title={t('panel.plan')}
                >
                    <BattlePlanEditor
                        campaignId={campaignId}
                        battleId={battle.id}
                        leaveRef={planLeave}
                        addToReserve={() =>
                            void closePlan(dialogs.addParticipant.showReserved)
                        }
                    />
                </ResponsiveDialog>
            </DialogBoundary>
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
