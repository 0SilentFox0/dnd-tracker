'use client';

import { useTranslations } from 'next-intl';
import {
    ArrowUpFromLine,
    EyeOff,
    Footprints,
    Hand,
    HandHelping,
    HeartHandshake,
    Hourglass,
    LogOut,
    type LucideIcon,
    Shield,
    Swords,
    Wind,
} from 'lucide-react';

import { OptionButton } from '@/components/hud/OptionButton';
import type { useCoreActions } from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { useTranslator } from '@/lib/i18n/react/use-translator';

const ACTION_ICONS: Record<string, LucideIcon> = {
    dash: Wind,
    disengage: LogOut,
    dodge: Shield,
    help: HandHelping,
    freeAlly: HeartHandshake,
    hide: EyeOff,
    ready: Hourglass,
    standUp: ArrowUpFromLine,
    grapple: Hand,
    shove: Swords,
    escape: Footprints,
};

interface CoreActionListProps {
    items: ReturnType<typeof useCoreActions>['items'];
    selected: string | null;
    onChoose(key: string): void;
}

/** The actions of the turn; the refused ones say why */
export function CoreActionList({
    items,
    selected,
    onChoose,
}: CoreActionListProps) {
    const t = useTranslations('battle.coreActions');

    const tDescription = useTranslator('battle');

    const tCost = useTranslations('spells.costs');

    const tActions = useTranslator('battleCommon');

    const text = useText();

    return (
        <div
            className="grid grid-cols-1 gap-1 sm:grid-cols-2"
            role="radiogroup"
            aria-label={t('action')}
        >
            {items.map(({ key, cost, ok, reason, price }) => {
                const Icon = ACTION_ICONS[key];

                return (
                    <OptionButton
                        key={key}
                        role="radio"
                        checked={selected === key}
                        disabled={!ok}
                        onClick={() => onChoose(key)}
                        text={{
                            icon: Icon && (
                                <Icon
                                    aria-hidden
                                    className="size-4 shrink-0 text-hud-accent-fg"
                                />
                            ),
                            title: tActions(`coreActions.${key}`),
                            meta: price
                                ? text(price)
                                : cost === 'movement'
                                  ? t('movement')
                                  : tCost(cost),
                            note: (
                                <>
                                    {tDescription(
                                        `coreActions.descriptions.${key}`
                                    )}
                                    {!ok && (
                                        <span className="block text-hud-danger">
                                            {reason && text(reason)}
                                        </span>
                                    )}
                                </>
                            ),
                        }}
                    />
                );
            })}
        </div>
    );
}
