'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import {
    useCreateBattle,
    useDeleteBattle,
    useUpdateBattle,
} from '../useBattles';

import { startBattle } from '@/lib/api/battles';
import {
    useConfirm,
    useNavigateFresh,
    useNotify,
    useUnsavedChangesGuard,
} from '@/lib/hooks/common';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import type { BattlePreparationParticipant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';
import type { CreateBattleData } from '@/types/battle-setup';

interface UseBattleFormParams {
    campaignId: string;
    battleId?: string;
    formData: {
        name: string;
        description: string;
        turnTimerSeconds: number | null;
    };
    participants: BattlePreparationParticipant[];
    map?: BattleMapConfig | null;
    startZones?: BattleMapConfig['startZones'];
    library?: { mapId: string | null; isLinked: boolean; unlink?: boolean };
}

/** Which map a save names: the linked one stays, otherwise the unlinked, the library one or the battle's own */
function mapPart({
    isLinked,
    unlink,
    libraryMapId,
    map,
    zones,
}: {
    isLinked: boolean | undefined;
    unlink: boolean | undefined;
    libraryMapId: string | null | undefined;
    map: BattleMapConfig | null | undefined;
    zones: BattleMapConfig['startZones'] | null;
}) {
    if (isLinked) return { startZones: zones };

    if (unlink) return { mapId: null, startZones: zones };

    if (libraryMapId) return { mapId: libraryMapId, startZones: zones };

    return { map: map ?? null };
}

function useSetupBattleDelete(
    campaignId: string,
    battleId: string | undefined,
    listHref: string
) {
    const t = useTranslations('battleSetup.form');

    const tActions = useTranslations('common.actions');

    const notify = useNotify();

    const confirm = useConfirm();

    const navigateFresh = useNavigateFresh();

    const remove = useDeleteBattle(campaignId);

    const handleDelete = useCallback(async () => {
        if (!battleId) return;

        if (
            !(await confirm({
                title: t('confirmDelete'),
                confirmLabel: tActions('delete'),
                destructive: true,
            }))
        )
            return;

        remove.mutate(battleId, {
            onSuccess: () => navigateFresh(listHref),
            onError: () => void notify(t('notify.deleteFailed')),
        });
    }, [
        battleId,
        confirm,
        remove,
        navigateFresh,
        listHref,
        notify,
        t,
        tActions,
    ]);

    return { remove: handleDelete, isPending: remove.isPending };
}

export function useBattleForm({
    campaignId,
    battleId,
    formData,
    participants,
    map,
    startZones,
    library,
}: UseBattleFormParams) {
    const libraryMapId = library?.mapId;

    const isLinked = library?.isLinked;

    const unlink = library?.unlink;

    const t = useTranslations('battleSetup.form');

    const notify = useNotify();

    const router = useRouter();

    const navigateFresh = useNavigateFresh();

    const create = useCreateBattle(campaignId);

    const update = useUpdateBattle(campaignId, battleId ?? '');

    const listHref = `/campaigns/${campaignId}/dm/battles`;

    const removal = useSetupBattleDelete(campaignId, battleId, listHref);

    // held from the submit until the new battle's page takes over: its start and navigation outlast the request
    const creating = useRef(false);

    const [opening, setOpening] = useState(false);

    const zones = battleId ? (startZones ?? null) : startZones;

    const body = useMemo(
        () => ({
            name: formData.name,
            description: formData.description,
            participants,
            turnTimerSeconds: formData.turnTimerSeconds,
            ...mapPart({ isLinked, unlink, libraryMapId, map, zones }),
        }),
        [formData, participants, isLinked, unlink, libraryMapId, map, zones]
    );

    // what a save of the form as it was opened would have sent
    const [opened] = useState(body);

    useUnsavedChangesGuard(
        !jsonEqual(opened, body) && !update.isSuccess && !opening
    );

    const handleSubmit = useCallback(
        (e: React.FormEvent, opts?: { start?: boolean }) => {
            e.preventDefault();

            if (participants.length === 0) {
                void notify(t('notify.noParticipants'));

                return;
            }

            if (battleId) {
                update.mutate(body, {
                    onSuccess: () => navigateFresh(listHref),
                    onError: (error) =>
                        void notify(
                            error instanceof Error
                                ? error.message
                                : t('notify.updateFailed')
                        ),
                });

                return;
            }

            if (creating.current) return;

            creating.current = true;
            setOpening(true);

            create.mutate(body as CreateBattleData, {
                onSuccess: async (battle) => {
                    let started = false;

                    if (opts?.start) {
                        try {
                            await startBattle(campaignId, battle.id, {});

                            started = true;
                        } catch (error) {
                            void notify(
                                error instanceof Error
                                    ? error.message
                                    : t('notify.startFailed')
                            );
                        }
                    }

                    router.push(
                        started
                            ? `/campaigns/${campaignId}/battles/${battle.id}`
                            : `${listHref}/${battle.id}`
                    );
                },
                onError: (error) => {
                    creating.current = false;
                    setOpening(false);
                    void notify(
                        error instanceof Error
                            ? error.message
                            : t('notify.createFailed')
                    );
                },
            });
        },
        [
            campaignId,
            battleId,
            body,
            participants.length,
            router,
            navigateFresh,
            notify,
            create,
            update,
            listHref,
            t,
        ]
    );

    return {
        status: {
            isSaving: battleId ? update.isPending : opening,
            isDeleting: removal.isPending,
        },
        actions: { submit: handleSubmit, remove: removal.remove },
    };
}
