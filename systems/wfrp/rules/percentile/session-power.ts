import type { ForcedResult } from './resolve';
import { testKeyMatches, type WfrpTestRef } from './test-bonus';
import { situationMatches } from './test-groups';

import { collectModifiers } from '@/lib/utils/battle/kit';
import { isRecord } from '@/lib/utils/common/records/is-record';
import type { SessionPowerKind } from '@/systems/wfrp/rules/abilities/effects-talent';
import type { WfrpEffect } from '@/systems/wfrp/rules/ability-effects';
import type { BattleParticipant } from '@/types/battle';

export interface SessionPowerOffer {
    key: string;
    power: SessionPowerKind;
    test?: string;
    when?: string;
    source: string;
}

type PowerEffect = Extract<WfrpEffect, { kind: 'wfrpSessionPower' }>;

/** Every once-per-session power the participant carries, one per ability */
export function sessionPowerOffers(
    p: BattleParticipant | undefined
): SessionPowerOffer[] {
    if (!p) return [];

    const seen = new Set<string>();

    return collectModifiers([p], p.basicInfo.id, {
        systemKind: 'wfrpSessionPower',
    }).entries.flatMap((e) => {
        const effect = e.effect as PowerEffect | undefined;

        const key = e.ability?.key;

        if (effect?.kind !== 'wfrpSessionPower' || !key || seen.has(key))
            return [];

        seen.add(key);

        const name = [e.source, e.label].find((v) => typeof v === 'string');

        return [
            {
                key,
                power: effect.power,
                ...(effect.test && { test: effect.test }),
                ...(effect.when && { when: effect.when }),
                source: name ?? '',
            },
        ];
    });
}

export const powerFits = (o: SessionPowerOffer, ref: WfrpTestRef): boolean =>
    (!o.test || testKeyMatches(o.test, ref)) && situationMatches(o.when, ref);

/** The offer `key` names, if it fits this test and has not been spent */
export function usablePower(
    offers: readonly SessionPowerOffer[],
    key: string | undefined,
    ref: WfrpTestRef,
    used: readonly string[]
): SessionPowerOffer | undefined {
    const found = offers.find((o) => o.key === key);

    return found && powerFits(found, ref) && !used.includes(found.key)
        ? found
        : undefined;
}

/** Stored as `{ key: 1 }` (the resources schema drops arrays); a legacy string[] still reads */
export const sessionUsedOf = (resources: unknown): string[] => {
    const raw = isRecord(resources) ? resources.sessionUsed : undefined;

    if (Array.isArray(raw))
        return raw.filter((v): v is string => typeof v === 'string');

    return isRecord(raw)
        ? Object.keys(raw).filter(
              (k) => typeof raw[k] === 'number' && raw[k] > 0
          )
        : [];
};

export const sessionUsedRecord = (
    keys: readonly string[]
): Record<string, number> => Object.fromEntries(keys.map((k) => [k, 1]));

const keepPositive = (n: number): number => Math.max(0, n);

const asIs = (n: number): number => n;

/** `ignoreNegatives` drops every negative modifier of the test */
export const softenerOf = (
    power: SessionPowerOffer | undefined
): ((n: number) => number) =>
    power?.power === 'ignoreNegatives' ? keepPositive : asIs;

export const powerForced = (
    power: SessionPowerOffer | undefined
): ForcedResult | undefined =>
    power?.power === 'autoPass' ? { outcome: 'success', minSl: 0 } : undefined;
