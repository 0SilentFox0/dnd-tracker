'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Zap } from 'lucide-react';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { HudButton } from '@/components/hud';
import { useAbilityText } from '@/lib/hooks/abilities';
import type { useAbilityPicker } from '@/lib/hooks/battle';
import { useBattleSceneData } from '@/lib/hooks/battle';
import { useFormatDuration } from '@/lib/i18n/react/use-duration';
import { useText } from '@/lib/i18n/react/use-text';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';

interface BonusMoveTileProps {
    icon: ReactNode;
    label: ReactNode;
    disabled: boolean;
    onClick: () => void;
}

export function BonusMoveTile({
    icon,
    label,
    disabled,
    onClick,
}: BonusMoveTileProps) {
    return (
        <HudButton
            type="button"
            data-ux-tile
            disabled={disabled}
            onClick={onClick}
            className="flex min-h-14 w-full items-center gap-3 border border-white/15 px-3 py-2.5 text-left disabled:opacity-50"
        >
            {icon}
            <span className="hud-sc block font-bold">{label}</span>
        </HudButton>
    );
}

interface AbilityTileProps {
    option: ReturnType<typeof useAbilityPicker>['abilities'][number];
    isPending: boolean;
    onPick: () => void;
}

export function AbilityTile({
    option: { ability, cooldownLeft, pool, blocked },
    isPending,
    onPick,
}: AbilityTileProps) {
    const t = useTranslations('battleWizards');

    const formatDuration = useFormatDuration();

    const text = useText();

    const abilityText = useAbilityText(
        useBattleSceneData().battle.rules.scales?.list
    );

    const icon = ability.icon ?? ability.source.icon;

    return (
        <HudButton
            type="button"
            data-ux-tile
            disabled={blocked || isPending}
            onClick={onPick}
            className="flex min-h-12 w-full items-center gap-3 border border-white/15 px-3 py-2.5 text-left disabled:opacity-50"
        >
            {icon ? (
                <OptimizedImage
                    src={icon}
                    alt=""
                    width={40}
                    height={40}
                    className="size-10 shrink-0 rounded-sm object-cover"
                />
            ) : (
                <Zap className="size-10 shrink-0 p-2 text-hud-accent-fg" />
            )}
            <span className="min-w-0">
                <span className="hud-sc block font-bold">
                    {text(abilityLabel(ability))}
                    {cooldownLeft > 0 && (
                        <span className="ml-2 text-xs font-normal text-hud-soft">
                            {t('bonus.cooldown', {
                                duration: formatDuration(cooldownLeft),
                            })}
                        </span>
                    )}
                    {pool && (
                        <span className="ml-2 text-xs font-normal text-hud-soft">
                            {pool.label} {pool.left}/{pool.max} · −{pool.cost}
                        </span>
                    )}
                </span>
                <span className="line-clamp-2 text-xs text-hud-soft">
                    {ability.details
                        ? text(ability.details)
                        : (ability.description ??
                          ability.effects.map(abilityText.effect).join(', '))}
                </span>
            </span>
        </HudButton>
    );
}
