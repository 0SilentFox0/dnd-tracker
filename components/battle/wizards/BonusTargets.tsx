'use client';

import { useTranslations } from 'next-intl';

import { HealthLabel } from '@/components/battle/hud';
import { TargetButton } from '@/components/battle/wizards/TargetButton';
import { HudButton } from '@/components/hud';
import { type useAbilityPicker, useBattleSceneData } from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/use-text';
import { isHostile } from '@/lib/utils/battle/modes/engine';
import { IN_FOG } from '@/lib/utils/battle/validation/hidden-by-fog';
import type { BattleParticipant } from '@/types/battle';

interface BonusTargetsProps {
    participant: BattleParticipant;
    aiming: ReturnType<typeof useAbilityPicker>['aiming'];
    isPending: boolean;
}

export function BonusTargets({
    participant,
    aiming: { candidates, picked, max, inFog, choose, confirm },
    isPending,
}: BonusTargetsProps) {
    const t = useTranslations('battleWizards');

    const text = useText();

    const { battle } = useBattleSceneData();

    const trailing = (target: BattleParticipant) => {
        if (inFog(target))
            return (
                <span className="ml-auto text-sm italic">{text(IN_FOG)}</span>
            );

        if (isHostile(battle.map, participant, target))
            return <HealthLabel participant={target} />;

        return (
            <span className="ml-auto text-sm text-hud-text">
                {target.combatStats.currentHp} / {target.combatStats.maxHp}
            </span>
        );
    };

    return (
        <>
            {candidates.map((target) => (
                <TargetButton
                    key={target.basicInfo.id}
                    participant={target}
                    tone="gold"
                    selected={picked.includes(target.basicInfo.id)}
                    disabled={isPending || inFog(target)}
                    onClick={() => choose(target.basicInfo.id)}
                    trailing={trailing(target)}
                />
            ))}
            {max > 1 && (
                <HudButton
                    type="button"
                    disabled={picked.length === 0 || isPending}
                    onClick={confirm}
                    className="hud-sc flex h-12 w-full items-center justify-center border border-hud-accent disabled:opacity-50"
                >
                    {t('bonus.confirm', { picked: picked.length, max })}
                </HudButton>
            )}
        </>
    );
}
