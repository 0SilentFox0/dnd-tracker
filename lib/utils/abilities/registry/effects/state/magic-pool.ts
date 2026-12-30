import { type FieldMeta, TARGET_FIELD } from '../../fields';

import { ParticipantSourceType } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { resolveAmount } from '@/lib/utils/abilities/engine/core/formula/amount';
import {
    findParticipant,
    updateParticipant,
} from '@/lib/utils/abilities/engine/core/participants';
import { eventDamage } from '@/lib/utils/abilities/engine/core/run/events';
import type {
    EffectApplyInput,
    EffectApplyResult,
} from '@/lib/utils/abilities/registry/effects/types';
import { amountSegment } from '@/lib/utils/abilities/registry/labels';
import type { Effect } from '@/lib/utils/abilities/schema';
import { seg } from '@/lib/utils/abilities/segments';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { manaLeft } from '@/lib/utils/battle/spell/pay/mana';
import {
    returnToPool,
    takeFromPool,
    usedOf,
} from '@/lib/utils/battle/spell/pay/pool-use';
import { priceOf } from '@/lib/utils/battle/spell/pay/price';
import { type SpellUnit, spellUnits } from '@/lib/utils/battle/spell/pay/units';
import { byRank } from '@/lib/utils/rules/magic-layers/ranks';
import type { BattleParticipant } from '@/types/battle';
import type { CastLayer } from '@/types/battle/cast-layer';
import type { LogLine, TextArg } from '@/types/text';

type Of<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

interface Change {
    participant: BattleParticipant;
    messages: LogLine[];
}

const manaLine = (
    before: BattleParticipant,
    after: BattleParticipant
): LogLine[] => {
    const from = manaLeft(before)?.current;

    const to = manaLeft(after)?.current;

    const pool: TextArg =
        after.battleData.pools?.[MANA_KEY]?.label ||
        textRef('abilityText.derived.defaultMana');

    return from === undefined || to === undefined || from === to
        ? []
        : [
              textRef('abilityText.log.changeMana', {
                  target: after.basicInfo.name,
                  pool,
                  from,
                  to,
              }),
          ];
};

const manaChange = (
    before: BattleParticipant,
    after: BattleParticipant
): Change => ({ participant: after, messages: manaLine(before, after) });

const priceAt = (layer: CastLayer, level: number): number =>
    priceOf(layer, { level }, level).pay;

/** The price of the highest level the hero can still pay for */
function drainedPrice(layer: CastLayer, current: number): number {
    const top = layer.top || layer.prices.length;

    for (let level = top; level > 0; level--) {
        const price = priceAt(layer, level);

        if (price > 0 && price <= current) return price;
    }

    return 0;
}

const unitLine = (
    key: 'Restored' | 'Drained',
    p: BattleParticipant,
    unit: SpellUnit,
    ability: TextArg
): LogLine => {
    const spell = p.spellcasting.layer?.spells?.[unit.spellId]?.name ?? '';

    const kind = p.spellcasting.layer?.pay === 'copies' ? 'copy' : 'charge';

    return textRef(`abilityText.log.${kind}${key}`, {
        ...(key === 'Restored' && { ability }),
        target: p.basicInfo.name,
        ...(kind === 'copy' && { level: unit.level }),
        spell,
    });
};

/** What "restore a slot" gives a hero who does not pay with slots; null when this payment has nothing to give */
export function restoreReserve(
    input: EffectApplyInput<Of<'restoreSpellSlot'>>,
    p: BattleParticipant,
    castLevel: number | undefined
): Change | null {
    const { layer } = p.spellcasting;

    const { effect, event, ctx } = input;

    if (layer?.pay === 'mana') {
        const level =
            castLevel ??
            ((event.type === 'spellCast' && event.slotLevel) || 1);

        return manaChange(
            p,
            returnToPool(p, MANA_KEY, priceAt(layer, level) * effect.count)
        );
    }

    if (layer?.pay !== 'copies' && layer?.pay !== 'charges') return null;

    let next = p;

    const messages: LogLine[] = [];

    for (let i = 0; i < effect.count; i++) {
        const unit = spellUnits(next, byRank(ctx.rules, ctx.rules.magicLayers))
            .filter(
                (u) =>
                    usedOf(next, u.key) > 0 &&
                    (!castLevel || u.level === castLevel)
            )
            .sort((a, b) => a.level - b.level)[0];

        if (!unit) break;

        next = returnToPool(next, unit.key, 1);
        messages.push(
            unitLine('Restored', next, unit, abilityLabel(input.ability))
        );
    }

    return { participant: next, messages };
}

/** What "drain a slot" takes from a hero who does not pay with slots */
export function drainReserve(
    input: EffectApplyInput<Of<'drainSpellSlot'>>,
    p: BattleParticipant
): Change | null {
    const { layer } = p.spellcasting;

    const { effect, ctx } = input;

    if (layer?.pay === 'mana') {
        let next = p;

        for (let i = 0; i < effect.count; i++) {
            const price = drainedPrice(layer, manaLeft(next)?.current ?? 0);

            next = takeFromPool(next, MANA_KEY, price);
        }

        return manaChange(p, next);
    }

    if (layer?.pay !== 'copies' && layer?.pay !== 'charges') return null;

    let next = p;

    const messages: LogLine[] = [];

    for (let i = 0; i < effect.count; i++) {
        const unit = spellUnits(next, byRank(ctx.rules, ctx.rules.magicLayers))
            .filter(
                (u) =>
                    u.pool.max > usedOf(next, u.key)
            )
            .sort((a, b) => b.level - a.level)[0];

        if (!unit) break;

        next = takeFromPool(next, unit.key, 1, unit.pool);
        messages.push(unitLine('Drained', next, unit, ''));
    }

    return { participant: next, messages };
}

function applyChangeMana(
    input: EffectApplyInput<Of<'changeMana'>>
): EffectApplyResult {
    const { effect, ctx } = input;

    const owner = findParticipant(input.participants, input.ownerId);

    let ps = input.participants;

    const messages: LogLine[] = [];

    for (const id of input.targetIds) {
        const target = findParticipant(ps, id);

        if (!owner || !target) continue;

        const name = { target: target.basicInfo.name };

        if (target.basicInfo.sourceType === ParticipantSourceType.UNIT) {
            messages.push(textRef('abilityText.log.creatureMana', name));
            continue;
        }

        if (!manaLeft(target)) {
            messages.push(textRef('abilityText.log.noMana', name));
            continue;
        }

        const amount = resolveAmount(effect.amount, {
            owner,
            target,
            eventDamage: eventDamage(input.event),
            rng: ctx.rng,
            participants: ps,
            rules: ctx.rules,
        });

        const next =
            effect.op === 'add'
                ? returnToPool(target, MANA_KEY, amount)
                : takeFromPool(target, MANA_KEY, amount);

        ps = updateParticipant(ps, id, () => next);
        messages.push(...manaLine(target, next));
    }

    return { participants: ps, messages };
}

export const MAGIC_POOL_ROWS = {
    changeMana: {
        kind: 'changeMana' as const,
        static: false,
        fields: [
            {
                name: 'op',
                input: 'select',
                options: [{ value: 'add' }, { value: 'subtract' }],
            },
            { name: 'amount', input: 'amount' },
            TARGET_FIELD,
        ] as FieldMeta[],
        describe: (e: Of<'changeMana'>) => [
            seg('summary.effects.changeMana', {
                op: e.op,
                amount:
                    typeof e.amount === 'number'
                        ? seg('summary.amount.value', { value: e.amount })
                        : amountSegment(e.amount),
            }),
        ],
        apply: applyChangeMana,
    },
};
