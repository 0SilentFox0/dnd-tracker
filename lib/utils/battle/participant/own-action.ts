import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

export function endOwnActionStates(
    p: BattleParticipant,
    keep?: ReadonlySet<string>
): BattleParticipant {
    return removeEffects(
        p,
        (e) => !!e.endsOn?.includes('ownAction') && !keep?.has(e.id)
    ).participant;
}

// the state an ability or a cast grants while spending its own action stays, a renewed one too; older ones end
export function spendKeepingNew(
    p: BattleParticipant,
    spend: (p: BattleParticipant) => BattleParticipant,
    before: readonly ActiveEffect[]
): BattleParticipant {
    const fresh = p.battleData.activeEffects.filter(
        (e) => e.endsOn?.includes('ownAction') && !before.includes(e)
    );

    const spent = spend(p);

    return fresh.length
        ? {
              ...spent,
              battleData: {
                  ...spent.battleData,
                  activeEffects: [...spent.battleData.activeEffects, ...fresh],
              },
          }
        : spent;
}
