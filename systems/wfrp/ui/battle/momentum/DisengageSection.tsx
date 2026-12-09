'use client';

import { useTranslations } from 'next-intl';

import { PanelButton } from './PanelButton';
import { RollSource, type RollSourceMode } from './RollSource';

import type { MomentumPanel } from '@/systems/wfrp/hooks/useMomentumPanel';

interface Props {
    panel: MomentumPanel;
    open: boolean;
    onToggle(): void;
    onRoll(roll?: number): void;
    source: { value: RollSourceMode; set(mode: RollSourceMode): void };
}

export function DisengageSection({
    panel,
    open,
    onToggle,
    onRoll,
    source,
}: Props) {
    const t = useTranslations('battleWfrp.ui.momentum');

    const free = panel.holds || panel.drilledFree;

    return (
        <>
            <PanelButton
                disabled={panel.isPending}
                aria-expanded={open}
                onClick={() => (free ? onRoll() : onToggle())}
            >
                {t(
                    panel.drilledFree
                        ? 'disengageDrilled'
                        : panel.holds
                          ? 'disengageFree'
                          : 'disengage'
                )}
            </PanelButton>
            {open && !free && (
                <RollSource source={source} onRoll={onRoll} />
            )}
        </>
    );
}
