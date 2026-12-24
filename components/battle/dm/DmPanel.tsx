'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { InitiativeOrderDialog } from './dialogs/InitiativeOrderDialog';
import { ConditionsDialog } from './ConditionsDialog';

import { AddParticipantDialog } from '@/components/battle/dm/dialogs/AddParticipantDialog';
import { AwaitingDmDialog } from '@/components/battle/dm/dialogs/AwaitingDmDialog';
import { ChangeHpDialog } from '@/components/battle/dm/dialogs/ChangeHpDialog';
import { DmCasterPickerDialog } from '@/components/battle/dm/dialogs/DmCasterPickerDialog';
import { usePublishDmRow } from '@/components/battle/dm/tools/dm-row-store';
import {
    DmToolsDrawer,
    type DmToolsDrawerProps,
} from '@/components/battle/dm/tools/DmToolsDrawer';
import { BattlePlanEditor } from '@/components/battle/plan/BattlePlanEditor';
import { DialogBoundary } from '@/components/battle/scene/BattleBoundaries';
import { useSystemBattleUi } from '@/components/battle/use-system-battle-ui';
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
import { LegendaryActionDialog } from '@/systems/d20/ui/battle/legendary/LegendaryActionDialog';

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

    const { caster, select } = useDmCaster();

    const book = useSpellBook(caster, { allSpells: true });

    const onPlace = useModeDmPlace(battle.map);

    const dm = useDmParticipantActions({ onChangeHp: dialogs.hp.show });

    usePublishDmRow(dm.row);

    const { conditions, systemConditions, legendary, initiative } = dm;

    const SystemDialog = useSystemBattleUi().ConditionsDialog;

    const conditionSources = (battle.initiativeOrder ?? [])
        .filter((p) => p.basicInfo.id !== conditions.target?.basicInfo.id)
        .map((p) => ({ id: p.basicInfo.id, name: p.basicInfo.name }));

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
            <DialogBoundary
                open={conditions.target?.basicInfo.id}
                onClose={conditions.close}
            >
                {SystemDialog ? (
                    <SystemDialog
                        participant={conditions.target}
                        onClose={conditions.close}
                        onSubmit={systemConditions.submit}
                        isPending={systemConditions.isPending}
                    />
                ) : (
                    <ConditionsDialog
                        participant={conditions.target}
                        standard={conditions.standard}
                        custom={conditions.custom}
                        sources={conditionSources}
                        onClose={conditions.close}
                        onSubmit={conditions.submit}
                        isPending={conditions.isPending}
                    />
                )}
            </DialogBoundary>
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
            <DialogBoundary
                open={legendary.target?.basicInfo.id}
                onClose={legendary.close}
            >
                <LegendaryActionDialog
                    participant={legendary.target}
                    onClose={legendary.close}
                />
            </DialogBoundary>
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
                open={dialogs.hp.target?.basicInfo.id}
                onClose={dialogs.hp.close}
            >
                <ChangeHpDialog
                    participant={dialogs.hp.target}
                    onClose={dialogs.hp.close}
                    isPending={pending.has('updateParticipant')}
                    onConfirm={(participantId, newHp) =>
                        actions.updateParticipant.mutate(
                            { participantId, data: { currentHp: newHp } },
                            { onSuccess: dialogs.hp.close }
                        )
                    }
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
                    onOpenChange={setPlanOpen}
                    hud
                    size="lg"
                    title={t('panel.plan')}
                >
                    <BattlePlanEditor
                        campaignId={campaignId}
                        battleId={battle.id}
                        addToReserve={() => {
                            setPlanOpen(false);
                            dialogs.addParticipant.showReserved();
                        }}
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
