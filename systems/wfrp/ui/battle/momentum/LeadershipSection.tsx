'use client';

import { useTranslations } from 'next-intl';

import { PanelButton } from './PanelButton';
import { RollSource, type RollSourceMode } from './RollSource';

import { cn } from '@/lib/utils';
import type { MomentumPanel } from '@/systems/wfrp/hooks/useMomentumPanel';

interface Props {
    panel: MomentumPanel;
    open: boolean;
    onToggle(): void;
    onDone(): void;
    source: { value: RollSourceMode; set(mode: RollSourceMode): void };
    ally: { value: string; set(id: string): void };
}

export function LeadershipSection({
    panel,
    open,
    onToggle,
    onDone,
    source,
    ally: allyState,
}: Props) {
    const t = useTranslations('battleWfrp.ui.momentum');

    const { value: ally, set: setAlly } = allyState;

    return (
        <>
            <PanelButton
                disabled={panel.isPending || panel.allies.length === 0}
                aria-expanded={open}
                onClick={onToggle}
            >
                {t('leadership')}
            </PanelButton>
            {open && (
                <div className="pb-1">
                    <div className="text-xs text-hud-soft">{t('ally')}</div>
                    {panel.allies.map((a) => (
                        <PanelButton
                            key={a.id}
                            aria-pressed={ally === a.id}
                            className={cn(
                                ally === a.id && 'bg-white/10 font-bold'
                            )}
                            onClick={() => setAlly(a.id)}
                        >
                            {a.name}
                        </PanelButton>
                    ))}
                    {ally && (
                        <RollSource
                            source={source}
                            onRoll={(roll) => {
                                onDone();
                                panel.act.leadership(ally, roll);
                            }}
                        />
                    )}
                </div>
            )}
        </>
    );
}
