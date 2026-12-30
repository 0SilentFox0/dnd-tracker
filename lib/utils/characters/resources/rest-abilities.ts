import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import { triggerMatches } from '@/lib/utils/abilities/registry/triggers';
import type { Effect } from '@/lib/utils/abilities/schema';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { priceOf } from '@/lib/utils/battle/spell/pay/price';
import { paysWithoutSlots, spellUnits } from '@/lib/utils/battle/spell/pay/units';
import { currentHp, withHp } from '@/lib/utils/characters/resources/hp';
import type { Rng } from '@/lib/utils/common/rng';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import { byRank } from '@/lib/utils/rules/magic-layers/ranks';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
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
    /** What came back is mana, a copy or a charge, not a slot */
    reserve?: true;
    /** The hero's payment has nothing a slot could become */
    noEffect?: true;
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
    rules: Pick<Ruleset, 'system'> & Partial<Pick<Ruleset, 'magicLayers'>>;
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

/** A rest ability for a hero who does not pay with slots: mana back, or a spent copy or charge of the lowest level */
function restoreOneReserve(
    r: CharacterResources,
    p: BattleParticipant,
    count: number,
    layers: MagicLayersRules
): { resources: CharacterResources; level: number } | null {
    const { layer } = p.spellcasting;

    const give = (
        key: string,
        amount: number,
        level: number
    ): { resources: CharacterResources; level: number } | null => {
        const { [key]: charge, ...rest } = r.charges ?? {};

        if (!charge?.used) return null;

        const used = charge.used - amount;

        return {
            resources: {
                ...r,
                charges:
                    used > 0 ? { ...rest, [key]: { ...charge, used } } : rest,
            },
            level,
        };
    };

    if (layer?.pay === 'mana')
        return give(MANA_KEY, count * priceOf(layer, { level: 1 }, 1).pay, 1);

    const unit = spellUnits(p, layers)
        .filter((u) => (r.charges?.[u.key]?.used ?? 0) > 0)
        .sort((a, b) => a.level - b.level)[0];

    return unit ? give(unit.key, count, unit.level) : null;
}

/** What the effects of one party's rest have written so far */
interface RestLedger {
    resources: Map<string, CharacterResources>;
    gains: RestAbilityGain[];
}

interface RestGrant {
    owner: RestAbilityMember;
    target: RestAbilityMember;
    name: string;
    input: RestAbilityInput;
}

const gainBase = ({ owner, target, name }: RestGrant) => ({
    ability: name,
    sourceId: idOf(owner),
    targetId: idOf(target),
});

function grantHp(
    ledger: RestLedger,
    grant: RestGrant,
    effect: Extract<Effect, { kind: 'tempHp' | 'heal' }>
) {
    const { owner, target, input } = grant;

    const id = idOf(target);

    const current = ledger.resources.get(id) as CharacterResources;

    const base = gainBase(grant);

    const amount = resolveAmount(effect.amount, {
        owner: owner.participant,
        target: target.participant,
        rng: input.rng,
        participants: input.party.map((m) => m.participant),
        rules: input.rules,
    });

    if (effect.kind === 'tempHp') {
        if (amount <= (current.tempHp ?? 0)) return;

        ledger.resources.set(id, { ...current, tempHp: amount });
        ledger.gains.push({ ...base, tempHp: amount });

        return;
    }

    const hp = currentHp(current, target.maxHp);

    const next = Math.min(target.maxHp, hp + amount);

    if (next <= hp) return;

    ledger.resources.set(id, withHp(current, next, target.maxHp));
    ledger.gains.push({ ...base, healed: next - hp });
}

function grantSlot(
    ledger: RestLedger,
    grant: RestGrant,
    effect: Extract<Effect, { kind: 'restoreSpellSlot' }>
) {
    const { target, input } = grant;

    const id = idOf(target);

    const current = ledger.resources.get(id) as CharacterResources;

    const base = gainBase(grant);

    const reserve = paysWithoutSlots(target.participant);

    const pay = target.participant.spellcasting.layer?.pay;

    if (reserve && pay !== 'mana' && pay !== 'copies' && pay !== 'charges') {
        ledger.gains.push({ ...base, noEffect: true });

        return;
    }

    const restored = reserve
        ? restoreOneReserve(
              current,
              target.participant,
              effect.count,
              byRank(
                  input.rules,
                  input.rules.magicLayers ?? MAGIC_LAYERS_DEFAULTS
              )
          )
        : restoreOneSlot(current, effect.count);

    if (!restored) return;

    ledger.resources.set(id, restored.resources);
    ledger.gains.push({
        ...base,
        slotLevel: restored.level,
        ...(reserve && { reserve: true }),
    });
}

function grantRestEffect(
    ledger: RestLedger,
    grant: RestGrant,
    effect: Effect
) {
    if (effect.kind === 'tempHp' || effect.kind === 'heal')
        grantHp(ledger, grant, effect);
    else if (effect.kind === 'restoreSpellSlot')
        grantSlot(ledger, grant, effect);
}

export function restAbilityOutcome(input: RestAbilityInput): {
    resources: Map<string, CharacterResources>;
    gains: RestAbilityGain[];
} {
    const { kind, party } = input;

    const resources = new Map(party.map((m) => [idOf(m), m.resources]));

    const gains: RestAbilityGain[] = [];

    const ledger: RestLedger = { resources, gains };

    const participants = party.map((m) => m.participant);

    const alive = (m: RestAbilityMember) => !resources.get(idOf(m))?.dead;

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

                for (const target of targets)
                    grantRestEffect(
                        ledger,
                        { owner, target, name: ability.name, input },
                        effect
                    );
            }
        }
    }

    return { resources, gains };
}
