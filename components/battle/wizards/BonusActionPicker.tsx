'use client';

import { useTranslations } from 'next-intl';
import { Move, Swords } from 'lucide-react';

import { AbilityTile, BonusMoveTile } from './BonusPickerTiles';
import { BonusTargets } from './BonusTargets';

import { AbilityAimPanel } from '@/components/battle/wizards/AbilityAimPanel';
import { HUD_SURFACE } from '@/components/hud';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import {
    useAbilityPicker,
    useBattleSceneData,
    useZoneMoveAim,
} from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { abilityLabel } from '@/lib/utils/abilities/build/resolve';
import { canSecondaryAttack } from '@/lib/utils/battle/attack/secondary-attack';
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

    const { battle } = useBattleSceneData();

    const text = useText();

    const { abilities, spent, isPending, aiming, mapAim, pick, reset } =
        useAbilityPicker(participant, trigger, { onOpenChange, onDone });

    const zoneAim = useZoneMoveAim(participant, trigger, () =>
        onOpenChange(false)
    );

    const { ability } = aiming;

    const changeOpen = (o: boolean) => {
        if (!o) reset();

        onOpenChange(o);
    };

    const options = (
        <>
            {trigger === 'bonusAction' &&
                onOffHand &&
                canSecondaryAttack(participant, battle.rules) && (
                    <BonusMoveTile
                        icon={
                            <Swords className="size-10 p-2 text-hud-accent-fg" />
                        }
                        label={t('bonus.offHand')}
                        disabled={isPending}
                        onClick={() => {
                            onOpenChange(false);
                            onOffHand();
                        }}
                    />
                )}
            {zoneAim.zones.map((zone) => (
                <BonusMoveTile
                    key={zone.id}
                    icon={
                        <Move className="size-10 shrink-0 p-2 text-hud-accent-fg" />
                    }
                    label={t(
                        zone.kind === 'sensor'
                            ? 'zones.moveEyeTile'
                            : 'zones.moveTile',
                        { name: zone.name, feet: zone.feet }
                    )}
                    disabled={zoneAim.isPending || spent}
                    onClick={() => zoneAim.start(zone)}
                />
            ))}
            {abilities.map((option) => (
                <AbilityTile
                    key={option.ability.key}
                    option={option}
                    isPending={isPending}
                    onPick={() => pick(option.ability)}
                />
            ))}
        </>
    );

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
                    {ability ? (
                        <BonusTargets
                            participant={participant}
                            aiming={aiming}
                            isPending={isPending}
                        />
                    ) : (
                        options
                    )}
                </div>
            </ResponsiveDialog>
        </>
    );
}
