import {
    capitalizeLine,
    lineKey,
    textRef,
} from '@/lib/i18n/translate/text-ref';
import type { Translator } from '@/lib/i18n/translate/translator';
import { resolveFlat } from '@/lib/utils/abilities/engine/core/formula/flat';
import { legacyActiveEffectModifiers } from '@/lib/utils/abilities/engine/effects/legacy-active-effects';
import { describeEffect } from '@/lib/utils/abilities/registry/effects';
import type { AnyEffect, Effect } from '@/lib/utils/abilities/schema';
import { flowSegments, joinSegments } from '@/lib/utils/abilities/segments';
import { summarizeAbility } from '@/lib/utils/abilities/summarize-ability';
import { HIDDEN_TEXT } from '@/lib/utils/battle/view/redaction/hidden-text';
import { durationRef } from '@/lib/utils/duration/format';
import { withScaleNames } from '@/lib/utils/rules/scales/label';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';
import type { LogLine } from '@/types/text';

const uniqueLines = (lines: LogLine[]): LogLine[] =>
    lines.filter(
        (line, i) =>
            lines.findIndex((other) => lineKey(other) === lineKey(line)) === i
    );

type NamedScales = Parameters<typeof withScaleNames>[1];

function withOwnerValues(x: Effect, owner?: BattleParticipant): Effect {
    if (
        !owner ||
        !('flat' in x) ||
        typeof x.flat !== 'object' ||
        !('formula' in x.flat)
    )
        return x;

    try {
        return { ...x, flat: resolveFlat(x.flat, owner) } as Effect;
    } catch {
        return x;
    }
}

/** owner: whose variables (hero_level, …) fill formulas, so the line shows a number. */
export function effectLines(
    e: ActiveEffect,
    t: Translator,
    owner?: BattleParticipant,
    scales: NamedScales = []
): LogLine[] {
    if (e.description) return [e.description];

    const guards = e.effects
        .filter((d) => d.type === 'guard')
        .map((d) =>
            textRef('battle.view.effects.guard', {
                name: e.source?.name ?? textRef('battle.view.effects.guardian'),
                value: d.value ?? 0,
            })
        );

    const text = (x: AnyEffect) =>
        capitalizeLine(
            joinSegments(
                t,
                describeEffect(
                    withScaleNames(withOwnerValues(x as Effect, owner), scales)
                )
            )
        );

    return uniqueLines([
        ...(e.abilityEffects ?? legacyActiveEffectModifiers(e)).map(text),
        ...(e.granted?.abilities ?? []).map(
            (a) =>
                `${a.name}: ${capitalizeLine(
                    joinSegments(
                        t,
                        flowSegments(
                            summarizeAbility(withScaleNames(a, scales))
                        )
                    )
                )}`
        ),
        ...guards,
    ]);
}

/** `Ability (owner)`; nothing when the reader may not know the ability */
export function effectSourceText({ source }: ActiveEffect): string | null {
    if (!source || source.abilityName === HIDDEN_TEXT) return null;

    return source.abilityName
        ? `${source.abilityName} (${source.name})`
        : source.name;
}

export function effectSummary(
    e: ActiveEffect,
    t: Translator,
    scales?: NamedScales
): LogLine[] {
    const what = effectLines(e, t, undefined, scales);

    const from = effectSourceText(e);

    return [
        ...what,
        ...(e.dotDamage
            ? [
                  textRef('battle.view.effects.dot', {
                      damage: e.dotDamage.dice
                          ? `${e.dotDamage.dice}${e.dotDamage.weakenPercent ? ` −${e.dotDamage.weakenPercent}%` : ''}`
                          : e.dotDamage.damagePerRound,
                      type: e.dotDamage.damageType,
                  }),
              ]
            : []),
        ...(e.hotHeal
            ? [
                  textRef(
                      e.hotHeal.temp
                          ? 'battle.view.effects.hotTemp'
                          : 'battle.view.effects.hot',
                      { heal: e.hotHeal.healPerRound }
                  ),
              ]
            : []),
        e.zone
            ? textRef('battle.view.effects.zone', {
                  name: e.source?.name ?? textRef('battle.view.effects.owner'),
              })
            : e.permanent
              ? textRef('battle.view.effects.permanent')
              : textRef('battle.view.effects.durationLeft', {
                    duration: durationRef(e.duration),
                }),
        ...(from
            ? [textRef('battle.view.effects.from', { source: from })]
            : []),
    ]
        .filter(Boolean)
        .filter(
            (line, i, all) =>
                all.findIndex((other) => lineKey(other) === lineKey(line)) === i
        );
}

const displayKey = (e: ActiveEffect) =>
    e.abilityEffects && !e.description && !e.zone
        ? [
              e.name,
              e.type,
              e.permanent ? 'p' : e.duration,
              e.source?.participantId,
              e.source?.abilityName,
          ].join('|')
        : null;

export function mergeEffectsForDisplay(
    effects: ActiveEffect[]
): ActiveEffect[] {
    const out: ActiveEffect[] = [];

    const byKey = new Map<string, number>();

    for (const e of effects) {
        const key = displayKey(e);

        const at = key === null ? undefined : byKey.get(key);

        if (at === undefined) {
            if (key !== null) byKey.set(key, out.length);

            out.push(e);
            continue;
        }

        const first = out[at];

        out[at] = {
            ...first,
            abilityEffects: [
                ...(first.abilityEffects ?? []),
                ...(e.abilityEffects ?? []),
            ],
            effects: [...first.effects, ...e.effects],
        };
    }

    return out;
}
