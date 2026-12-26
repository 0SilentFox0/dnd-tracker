'use client';

import { useTranslations } from 'next-intl';

import { modeUiOf } from '@/components/battle/modes';
import { AbilityAimPanel } from '@/components/battle/wizards/AbilityAimPanel';
import { HudButton } from '@/components/hud';
import { useBattleSceneData, useZoneMoveAim } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';

const noop = () => {};

/** The DM moves a zone or an eye for nothing, whatever the caster has spent. */
function ZoneCorrections({ hero }: { hero: BattleParticipant }) {
    const t = useTranslations('battleWizards');

    const aim = useZoneMoveAim(hero, 'correction', noop);

    return (
        <>
            {aim.zones.map((zone) => (
                <HudButton
                    key={zone.id}
                    type="button"
                    disabled={aim.isPending}
                    onClick={() => aim.start(zone)}
                    className="mt-2 min-h-10 w-full border border-dashed border-white/25 px-3 text-sm text-hud-soft"
                >
                    {t('zones.correctTile', { name: zone.name })}
                </HudButton>
            ))}
            {aim.aiming && (
                <AbilityAimPanel
                    name={aim.aiming.name}
                    onCancel={aim.cancel}
                />
            )}
        </>
    );
}

export function TurnMapControls({
    hero,
    acting,
}: {
    hero: BattleParticipant;
    acting: boolean;
}) {
    const { battle, viewer } = useBattleSceneData();

    const ui = modeUiOf(battle.map);

    return (
        <>
            {acting && ui?.TurnControls && <ui.TurnControls hero={hero} />}
            {viewer?.isDM && <ZoneCorrections hero={hero} />}
        </>
    );
}
