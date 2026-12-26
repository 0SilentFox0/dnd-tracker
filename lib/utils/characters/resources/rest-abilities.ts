import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { triggerMatches } from '@/lib/utils/abilities/registry/triggers';
import type { Effect } from '@/lib/utils/abilities/schema';
import { currentHp, withHp } from '@/lib/utils/characters/resources/hp';
import type { Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { slotRestoreOrder } from '@/lib/utils/spells/slot-keys';
import type { BattleParticipant } from '@/types/battle';
import type { CharacterResources } from '@/types/characters/state';

export interface RestAbilityGain {
    ability: string;
    sourceId: string;
    targetId: string;
    tempHp?: number;
    healed?: number;
    slotLevel?: number;
}

export interface RestAbilityMember {
    participant: BattleParticipant;
    resources: CharacterResources;
    maxHp: number;
}

export interface RestAbilityInput {
    kind: 'short' | 'long';
    party: RestAbilityMember[];
    rng: Rng;
    rules: Pick<Ruleset, 'system'>;
}

const idOf = (m: RestAbilityMember) => m.participant.basicInfo.sourceId;

function restoreOneSlot(
    r: CharacterResources,
    count: number
): { resources: CharacterResources; level: number } | null {
    const spent = r.slotsSpent ?? {};

    const key = slotRestoreOrder(spent).find((k) => spent[k] > 0);

    if (!key) return null;

    const left = spent[key] - count;

    const { [key]: _gone, ...rest } = spent;

    return {
        resources: { ...r, slotsSpent: left > 0 ? { ...rest, [key]: left } : rest },
        level: Number(key) || 0,
    };
}

export function restAbilityOutcome(input: RestAbilityInput): {
    resources: Map<string, CharacterResources>;
    gains: RestAbilityGain[];
} {
    const { kind, party, rng, rules } = input;

    const resources = new Map(party.map((m) => [idOf(m), m.resources]));

    const gains: RestAbilityGain[] = [];

    const participants = party.map((m) => m.participant);

    const alive = (m: RestAbilityMember) => !resources.get(idOf(m))?.dead;

    const apply = (
        owner: RestAbilityMember,
        target: RestAbilityMember,
        name: string,
        effect: Effect
    ) => {
        const id = idOf(target);

        const current = resources.get(id) as CharacterResources;

        const base = { ability: name, sourceId: idOf(owner), targetId: id };

        if (effect.kind === 'tempHp' || effect.kind === 'heal') {
            const amount = resolveAmount(effect.amount, {
                owner: owner.participant,
                target: target.participant,
                rng,
                participants,
                rules,
            });

            if (effect.kind === 'tempHp') {
                if (amount <= (current.tempHp ?? 0)) return;

                resources.set(id, { ...current, tempHp: amount });
                gains.push({ ...base, tempHp: amount });

                return;
            }

            const hp = currentHp(current, target.maxHp);

            const next = Math.min(target.maxHp, hp + amount);

            if (next <= hp) return;

            resources.set(id, withHp(current, next, target.maxHp));
            gains.push({ ...base, healed: next - hp });

            return;
        }

        if (effect.kind === 'restoreSpellSlot') {
            const restored = restoreOneSlot(current, effect.count);

            if (!restored) return;

            resources.set(id, restored.resources);
            gains.push({ ...base, slotLevel: restored.level });
        }
    };

    for (const owner of party) {
        if (!alive(owner)) continue;

        for (const ability of owner.participant.battleData.resolvedAbilities) {
            if (
                ability.trigger.event !== 'rest' ||
                !triggerMatches(
                    ability.trigger,
                    {
                        type: 'rest',
                        kind,
                        actorId: owner.participant.basicInfo.id,
                    },
                    owner.participant,
                    participants
                )
            )
                continue;

            for (const effect of ability.effects) {
                const wide =
                    'target' in effect && effect.target === 'allAllies';

                const targets = wide
                    ? [owner, ...party.filter((m) => m !== owner)]
                          .filter(alive)
                          .slice(0, ability.maxTargets)
                    : [owner];

                for (const t of targets) apply(owner, t, ability.name, effect);
            }
        }
    }

    return { resources, gains };
}
