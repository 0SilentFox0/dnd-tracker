import type { ActiveEffect, BattleParticipant } from '@/types/battle';

type Granted = NonNullable<ActiveEffect['granted']>;

export const grantHasKind = (granted: Granted | undefined, kind: string) =>
    !!granted?.abilities.some((a) => a.effects.some((x) => x.kind === kind));

export const grantedEffects = (p: BattleParticipant, kind: string) =>
    p.battleData.activeEffects.flatMap((e) =>
        (e.granted?.abilities ?? []).flatMap((a) =>
            a.effects.filter((x) => x.kind === kind)
        )
    );
