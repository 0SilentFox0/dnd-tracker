import { useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import type { CastTestProps } from '@/components/systems/types';
import { cn } from '@/lib/utils';
import {
    type CritBonus,
    editionOf,
    fateLeftOf,
    wfrpState,
} from '@/systems/wfrp/rules/public';
import {
    castChoices,
    D100RollPicker,
    fortuneControls,
} from '@/systems/wfrp/ui/public';
import type { CastPreview } from '@/systems/wfrpmagic/rules/cast-preview';
import { isPrayerKind } from '@/systems/wfrpmagic/rules/cast-test/targets';
import { NO_OVERCAST_KINDS } from '@/systems/wfrpmagic/rules/constants';
import { overcastDirections } from '@/systems/wfrpmagic/rules/overcast';
import { prayerDirections } from '@/systems/wfrpmagic/rules/prayer-overcast';
import { OvercastPicker } from '@/systems/wfrpmagic/ui/battle/OvercastPicker';
import { PrayerOvercastPicker } from '@/systems/wfrpmagic/ui/battle/PrayerOvercastPicker';

const CRIT_BONUSES = [
    'criticalDamage',
    'totalPower',
    'unstoppableForce',
] as const;

const chip = (on: boolean) =>
    cn(
        'flex-1 border-l border-white/20 text-sm first:border-l-0',
        on ? 'bg-white/10 font-bold text-[var(--ink)]' : 'text-hud-soft'
    );

type Translate = ReturnType<typeof useTranslations<'wfrpMagic.ui.cast'>>;

type Choices = ReturnType<typeof castChoices>;

function castOptionRows(t: Translate, choices: Choices, kind?: string) {
    return [
        {
            label: t('critBonus'),
            list: CRIT_BONUSES as readonly string[],
            value: choices.critBonus ?? 'totalPower',
            pick: (v: string) =>
                choices.set({ critBonus: v as CritBonus }),
            name: (v: string) => t(`critBonuses.${v as CritBonus}`),
            show: kind !== 'petty',
        },
    ];
}

function rolledLabel(
    t: Translate,
    state: CastTestProps['book']['state']
): string | null {
    if (state.castServer) return t('rolledAuto');

    if (state.castRoll === undefined) return null;

    return state.castSecond === undefined
        ? t('rolled', { roll: state.castRoll })
        : t('rolledReroll', { roll: state.castRoll, second: state.castSecond });
}

export function CastTestBody({
    book: { state, view, actions },
}: CastTestProps) {
    const t = useTranslations('wfrpMagic.ui.cast');

    const { caster } = view;

    const cast = view.cast as CastPreview | null;

    const left = (caster && wfrpState(caster).fortune) ?? 0;

    const fateLeft = caster ? fateLeftOf(caster) : 0;

    if (!cast) return null;

    const canon = editionOf(view.rules).magicModel === 'canon5e';

    const choices = castChoices(state.castSystem, (slot) =>
        actions.setCastSystem(slot ?? null)
    );

    const magic = view.selected?.casting?.magic;

    const kind = magic?.kind;

    const prayers =
        canon && view.selected && magic && isPrayerKind(magic.kind)
            ? prayerDirections(magic.kind, view.selected)
            : [];

    const directions =
        canon && view.selected && magic && !NO_OVERCAST_KINDS.has(magic.kind)
            ? overcastDirections(magic, view.selected)
            : [];

    const options = canon ? castOptionRows(t, choices, kind) : [];

    const rolled = rolledLabel(t, state);

    return (
        <div className="mt-2">
            <div className="text-sm text-hud-ink">
                {t('line', {
                    cn: cast.cn ?? 0,
                    target: cast.target,
                    channelled: cast.channelled,
                    armour: cast.armourSl,
                })}
            </div>
            <D100RollPicker
                fortune={{
                    available: left >= 1 || fateLeft >= 1,
                    left,
                    fateLeft,
                    ...fortuneControls(state.castSystem, view.rules, (slot) =>
                        actions.setCastSystem(slot ?? null)
                    ),
                }}
                onRoll={actions.setCastRoll}
                onAuto={() => actions.setCastRoll()}
            />
            {options
                .filter((o) => o.show)
                .map((o) => (
                    <div
                        key={o.label}
                        role="group"
                        aria-label={o.label}
                        className="mt-2 flex h-9 border border-white/20"
                    >
                        {o.list.map((v) => (
                            <HudButton
                                key={v}
                                type="button"
                                aria-pressed={o.value === v}
                                onClick={() => o.pick(v)}
                                className={chip(o.value === v)}
                            >
                                {o.name(v)}
                            </HudButton>
                        ))}
                    </div>
                ))}
            {prayers.length > 0 && (
                <PrayerOvercastPicker
                    value={choices.prayer}
                    directions={prayers}
                    onChange={(next) => choices.set({ prayer: next })}
                />
            )}
            {caster && directions.length > 0 && (
                <OvercastPicker
                    caster={caster}
                    value={choices.overcast}
                    directions={directions}
                    onChange={(next) => choices.set({ overcast: next })}
                />
            )}
            {rolled && (
                <div role="status" className="mt-2 text-sm text-[var(--ink)]">
                    {rolled}
                </div>
            )}
        </div>
    );
}
