'use client';

import { useMemo, useState } from 'react';

import { BattleStatus } from '@/lib/constants/battle';
import type { BattleSceneValue } from '@/lib/hooks/battle/types';
import { buildMockParticipants } from '@/lib/utils/battle/preview/mock-participants';
import { deriveScene } from '@/lib/utils/battle/view/derive-scene';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { BattleScene } from '@/types/api';
import type { HudViewer } from '@/types/battle/interface';

const MOCK_USER = 'mock-user';

const TURN_SECONDS = 90;

const noop = () => {};

const idleDialog = { open: false, setOpen: noop };

/** A made-up battle for the block previews: nothing in it loads or sends */
export function usePreviewScene(
    campaignId: string,
    rules: Ruleset,
    viewer: HudViewer
): BattleSceneValue {
    const [participants] = useState(buildMockParticipants);

    const [turnStartedAt] = useState(() => new Date().toISOString());

    return useMemo(() => {
        const battle = {
            id: 'preview',
            campaignId,
            name: 'preview',
            status: BattleStatus.ACTIVE,
            participants: [],
            currentRound: 3,
            currentTurnIndex: 0,
            initiativeOrder: participants,
            battleLog: [],
            createdAt: turnStartedAt,
            turnStartedAt,
            turnTimerSeconds: TURN_SECONDS,
            rules,
            isDM: viewer === 'dm',
        } satisfies BattleScene;

        const value: Partial<BattleSceneValue> = {
            ...deriveScene(battle, MOCK_USER, null),
            campaignId,
            battleId: battle.id,
            battle,
            effects: new Map(),
            dmControl: { id: null, set: noop },
            select: noop,
            clickParticipant: noop,
            openParticipant: noop,
            readBattle: () => battle,
            dialogs: { awaitingDm: idleDialog, resultScreen: idleDialog },
            connection: 'connected',
            playerView: { available: false, enabled: false, toggle: noop },
            selectedId: null,
            toast: { message: null, show: noop, dismiss: noop },
            result: { fx: null, show: noop },
            log: { open: false, focus: null, show: noop, close: noop },
            logHistory: {
                canLoadEarlier: false,
                isLoading: false,
                loadEarlier: noop,
            },
            actions: {} as BattleSceneValue['actions'],
            anyPending: false,
            // no previewed block reads them
            intents: {} as BattleSceneValue['intents'],
        };

        return value as BattleSceneValue;
    }, [campaignId, rules, viewer, participants, turnStartedAt]);
}
