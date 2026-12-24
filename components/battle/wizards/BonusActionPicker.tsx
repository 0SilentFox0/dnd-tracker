'use client';

import { useTranslations } from 'next-intl';
import { Move, Swords, Zap } from 'lucide-react';

import { HealthLabel } from '@/components/battle/hud';
import { AbilityAimPanel } from '@/components/battle/wizards/AbilityAimPanel';
import { TargetButton } from '@/components/battle/wizards/TargetButton';
import { OptimizedImage } from '@/components/common/entity/OptimizedImage';
import { HUD_SURFACE, HudButton } from '@/components/hud';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useAbilityText } from '@/lib/hooks/abilities';
import {
    useAbilityPicker,
    useBattleSceneData,
    useZoneMoveAim,
} from '@/lib/hooks/battle';
import { useFormatDuration } from '@/lib/i18n/use-duration';
import { useText } from '@/lib/i18n/use-text';
import { cn } from '@/lib/utils';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { canSecondaryAttack } from '@/lib/utils/battle/attack/secondary-attack';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { IN_FOG } from '@/lib/utils/battle/validation/hidden-by-fog';
import type { BattleParticipant } from '@/types/battle';

export function BonusActionPicker({
    participant,
    open,
    onOpenChange,
    onDone,
    trigger = 'bonusAction',
    onOffHand,
}: {
    participant: BattleParticipant;
    open: boolean;
    onOpenChange: (o: boolean) => void;
    onDone: () => void;
    trigger?: 'bonusAction' | 'action';
    onOffHand?: () => void;
}) {
    const t = useTranslations('battleWizards');

    const formatDuration = useFormatDuration();

    const { battle } = useBattleSceneData();

    const text = useText();

    const { abilities, isPending, aiming, mapAim, pick, reset } =
        useAbilityPicker(participant, trigger, { onOpenChange, onDone });

    const zoneAim = useZoneMoveAim(participant, trigger, () =>
        onOpenChange(false)
    );

    const abilityText = useAbilityText();

    const { ability, max, candidates, picked } = aiming;

    const changeOpen = (o: boolean) => {
        if (!o) reset();

        onOpenChange(o);
    };

    return (
        <>
            {mapAim.ability && (
                <AbilityAimPanel
                    name={text(abilityLabel(mapAim.ability))}
                    onCancel={mapAim.cancel}
                />
            )}
            {zoneAim.aiming && (
                <AbilityAimPanel
                    name={zoneAim.aiming.name}
                    onCancel={zoneAim.cancel}
                />
            )}
            <ResponsiveDialog
                open={open}
                onOpenChange={changeOpen}
                title={
                    ability
                        ? t('bonus.target', {
                              name: text(abilityLabel(ability)),
                          })
                        : trigger === 'action'
                          ? t('bonus.ability')
                          : t('bonus.title')
                }
                className={cn(HUD_SURFACE, 'border-white/25 bg-hud-surface')}
            >
                <div className="space-y-2">
                    {!ability &&
                        trigger === 'bonusAction' &&
                        onOffHand &&
                        canSecondaryAttack(participant, battle.rules) && (
                            <HudButton
                                type="button"
                                data-ux-tile
                                disabled={isPending}
                                onClick={() => {
                                    onOpenChange(false);
                                    onOffHand();
                                }}
                                className="flex min-h-14 w-full items-center gap-3 border border-white/15 px-3 py-2.5 text-left disabled:opacity-50"
                            >
                                <Swords className="size-10 p-2 text-hud-accent-fg" />
                                <span className="hud-sc block font-bold">
                                    {t('bonus.offHand')}
                                </span>
                            </HudButton>
                        )}
                    {!ability &&
                        zoneAim.zones.map((zone) => (
                            <HudButton
                                key={zone.id}
                                type="button"
                                data-ux-tile
                                disabled={zoneAim.isPending}
                                onClick={() => zoneAim.start(zone)}
                                className="flex min-h-14 w-full items-center gap-3 border border-white/15 px-3 py-2.5 text-left disabled:opacity-50"
                            >
                                <Move className="size-10 shrink-0 p-2 text-hud-accent-fg" />
                                <span className="hud-sc block font-bold">
                                    {t(
                                        zone.kind === 'sensor'
                                            ? 'zones.moveEyeTile'
                                            : 'zones.moveTile',
                                        { name: zone.name, feet: zone.feet }
                                    )}
                                </span>
                            </HudButton>
                        ))}
                    {!ability &&
                        abilities.map(({ ability: a, cooldownLeft, pool }) => {
                            const icon = a.icon ?? a.source.icon;

                            return (
                                <HudButton
                                    key={a.key}
                                    type="button"
                                    data-ux-tile
                                    disabled={cooldownLeft > 0 || isPending}
                                    onClick={() => pick(a)}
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
                                            {text(abilityLabel(a))}
                                            {cooldownLeft > 0 && (
                                                <span className="ml-2 text-xs font-normal text-hud-soft">
                                                    {t('bonus.cooldown', {
                                                        duration:
                                                            formatDuration(
                                                                cooldownLeft
                                                            ),
                                                    })}
                                                </span>
                                            )}
                                            {pool && (
                                                <span className="ml-2 text-xs font-normal text-hud-soft">
                                                    {pool.label} {pool.left}/
                                                    {pool.max} · −{pool.cost}
                                                </span>
                                            )}
                                        </span>
                                        <span className="line-clamp-2 text-xs text-hud-soft">
                                            {a.details
                                                ? text(a.details)
                                                : (a.description ??
                                                  a.effects
                                                      .map(abilityText.effect)
                                                      .join(', '))}
                                        </span>
                                    </span>
                                </HudButton>
                            );
                        })}
                    {ability &&
                        candidates.map((t) => (
                            <TargetButton
                                key={t.basicInfo.id}
                                participant={t}
                                tone="gold"
                                selected={picked.includes(t.basicInfo.id)}
                                disabled={isPending || aiming.inFog(t)}
                                onClick={() => aiming.choose(t.basicInfo.id)}
                                trailing={
                                    aiming.inFog(t) ? (
                                        <span className="ml-auto text-sm italic">
                                            {text(IN_FOG)}
                                        </span>
                                    ) : isHostile(
                                          battle.map,
                                          participant,
                                          t
                                      ) ? (
                                        <HealthLabel participant={t} />
                                    ) : (
                                        <span className="ml-auto text-sm text-hud-text">
                                            {t.combatStats.currentHp} /{' '}
                                            {t.combatStats.maxHp}
                                        </span>
                                    )
                                }
                            />
                        ))}
                    {ability && max > 1 && (
                        <HudButton
                            type="button"
                            disabled={picked.length === 0 || isPending}
                            onClick={aiming.confirm}
                            className="hud-sc flex h-12 w-full items-center justify-center border border-hud-accent disabled:opacity-50"
                        >
                            {t('bonus.confirm', { picked: picked.length, max })}
                        </HudButton>
                    )}
                </div>
            </ResponsiveDialog>
        </>
    );
}
