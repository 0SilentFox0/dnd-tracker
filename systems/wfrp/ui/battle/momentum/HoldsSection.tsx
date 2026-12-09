'use client';

import { useTranslations } from 'next-intl';

import { LeadershipSection } from './LeadershipSection';
import { PanelButton } from './PanelButton';
import type { RollSourceMode } from './RollSource';

import type { MomentumPanel } from '@/systems/wfrp/hooks/useMomentumPanel';

interface Props {
    panel: MomentumPanel;
    leadershipOpen: boolean;
    onToggleLeadership(): void;
    onLeadershipDone(): void;
    source: { value: RollSourceMode; set(mode: RollSourceMode): void };
    ally: { value: string; set(id: string): void };
}

export function HoldsSection({
    panel,
    leadershipOpen,
    onToggleLeadership,
    onLeadershipDone,
    source,
    ally,
}: Props) {
    const t = useTranslations('battleWfrp.ui.momentum');

    return (
        <>
            <PanelButton
                disabled={panel.isPending || panel.blocker !== null}
                onClick={panel.act.secondAttack}
            >
                {t('secondAttack')}
            </PanelButton>
            {panel.blocker && (
                <div className="text-xs text-hud-soft">
                    {t(`reason.${panel.blocker}`)}
                </div>
            )}
            {panel.can.drilled && (
                <PanelButton
                    disabled={panel.isPending}
                    onClick={panel.act.drilled}
                >
                    {t('drilled')}
                </PanelButton>
            )}
            <LeadershipSection
                panel={panel}
                open={leadershipOpen}
                onToggle={onToggleLeadership}
                onDone={onLeadershipDone}
                source={source}
                ally={ally}
            />
        </>
    );
}
