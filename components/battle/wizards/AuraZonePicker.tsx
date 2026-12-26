'use client';

import { useTranslations } from 'next-intl';

import { TargetButton } from '@/components/battle/wizards/TargetButton';
import { HudButton } from '@/components/hud';
import { useAbilityText } from '@/lib/hooks/abilities';
import type { AuraZoneStep } from '@/lib/hooks/battle';
import { useBattleSceneData } from '@/lib/hooks/battle';

export function AuraZonePicker({ step }: { step: AuraZoneStep }) {
    const { aura, candidates, selected, toggle, confirm, pending } = step;

    const t = useTranslations('battleWizards');

    const abilityText = useAbilityText(
        useBattleSceneData().battle.rules.scales?.list
    );

    const enemies = aura.target === 'nearbyEnemies';

    return (
        <div className="space-y-2 border border-hud-line bg-hud-panel-2 p-3">
            <div>
                <div className="hud-sc text-lg font-bold">
                    {t('aura.title', { name: aura.ability.name })}
                </div>
                <div className="text-xs text-hud-soft">
                    {t(enemies ? 'aura.hintEnemies' : 'aura.hintAllies', {
                        effects: aura.effects
                            .map(abilityText.effect)
                            .join(', '),
                    })}
                </div>
            </div>
            <div className="grid gap-1.5">
                {candidates.map((t) => (
                    <TargetButton
                        key={t.basicInfo.id}
                        participant={t}
                        tone="gold"
                        compact
                        selected={selected.includes(t.basicInfo.id)}
                        onClick={() => toggle(t.basicInfo.id)}
                    />
                ))}
            </div>
            <HudButton
                type="button"
                disabled={pending}
                onClick={() => void confirm()}
                className="hud-sc flex h-10 w-full items-center justify-center border border-hud-accent disabled:opacity-50"
            >
                {t('aura.confirm', { count: selected.length })}
            </HudButton>
        </div>
    );
}
