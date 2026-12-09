import { removeEffects } from '@/lib/utils/battle/conditions/query';
import type { BattleParticipant } from '@/types/battle';

export function endOwnActionStates(
    p: BattleParticipant,
    keep?: ReadonlySet<string>
): BattleParticipant {
    return removeEffects(
        p,
        (e) => !!e.endsOn?.includes('ownAction') && !keep?.has(e.id)
    ).participant;
}

// the state an ability grants while spending its own action stays; older ones end
export function spendKeepingNew(
    p: BattleParticipant,
    spend: (p: BattleParticipant) => BattleParticipant,
    before: ReadonlySet<string>
): BattleParticipant {
    const fresh = p.battleData.activeEffects.filter(
        (e) => e.endsOn?.includes('ownAction') && !before.has(e.id)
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
