'use client';

import {
    isSystemActionPending,
    useBattleSceneActions,
    useBattleSceneData,
    useBattleSceneStatus,
    useUnseenPlace,
} from '@/lib/hooks/systems-kit';
import { canPay, inPlay, isHostile } from '@/lib/utils/battle/kit';
import { editionOf, groupLabel } from '@/systems/wfrp/rules/public';
import {
    frenzyOp,
    intimidateOp,
    passionOp,
} from '@/systems/wfrppsychology/api/battle';
import { isFrenzied, mayFrenzy } from '@/systems/wfrppsychology/rules/frenzy';
import {
    animosityDue,
    hatesTarget,
} from '@/systems/wfrppsychology/rules/passions';
import { psychologyState } from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';

export interface PsychologyPanel {
    canFrenzy: boolean;
    frenzy(): void;
    vent: { key: string; group: string }[];
    release: { key: string; group: string; passion: string }[];
    intimidate: { id: string; name: string }[];
    ventAnimosity(): void;
    releasePassion(key: string): void;
    intimidateFoe(targetId: string): void;
    isPending: boolean;
}

/** Null outside canon5e, off the hero's own turn, or when nothing psychological is available. */
export function usePsychologyPanel(
    hero: BattleParticipant
): PsychologyPanel | null {
    const { battle, turn, viewer } = useBattleSceneData();

    const { actions } = useBattleSceneActions();

    const status = useBattleSceneStatus();

    const unseenPlace = useUnseenPlace(hero);

    const participantId = hero.basicInfo.id;

    if (
        editionOf(battle.rules).psychologyModel !== 'extended' ||
        turn.current?.basicInfo.id !== participantId ||
        !inPlay(hero)
    )
        return null;

    const order = battle.initiativeOrder;

    const foes = order.filter(
        (o) =>
            o.basicInfo.id !== participantId &&
            inPlay(o) &&
            isHostile(battle.map, hero, o)
    );

    const canFrenzy =
        mayFrenzy(hero) &&
        !isFrenzied(hero) &&
        psychologyState(hero).frenzyTried !== battle.currentRound &&
        foes.length > 0;

    const vent = animosityDue(order, hero, battle.map).map((e) => ({
        ...e,
        group: groupLabel(e.group),
    }));

    const release = viewer.isDM
        ? Object.entries(psychologyState(hero).compelled ?? {}).map(([key, e]) => ({
              key,
              group: groupLabel(e.group),
              passion: e.kind ?? 'hatred',
          }))
        : [];

    const intimidate = canPay(
        hero,
        { kind: 'main', use: 'action:intimidate' },
        battle.rules
    )
        ? foes
              .filter((f) => !hatesTarget(f, hero) && !unseenPlace(f))
              .map((f) => ({ id: f.basicInfo.id, name: f.basicInfo.name }))
        : [];

    if (!canFrenzy && !vent.length && !release.length && !intimidate.length)
        return null;

    return {
        canFrenzy,
        frenzy: () =>
            actions.system.mutate(
                frenzyOp({ participantId, serverRoll: true })
            ),
        vent,
        release,
        intimidate,
        ventAnimosity: () =>
            actions.system.mutate(passionOp({ participantId, mode: 'vent' })),
        releasePassion: (key) =>
            actions.system.mutate(
                passionOp({ participantId, mode: 'release', key })
            ),
        intimidateFoe: (targetId) =>
            actions.system.mutate(
                intimidateOp({ participantId, targetId, serverRoll: true })
            ),
        isPending:
            isSystemActionPending(status, 'frenzy') ||
            isSystemActionPending(status, 'passion') ||
            isSystemActionPending(status, 'intimidate'),
    };
}
