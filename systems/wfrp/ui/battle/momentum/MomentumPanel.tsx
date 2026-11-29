'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ChoiceSection } from './ChoiceSection';
import { LeadershipSection } from './LeadershipSection';
import { PanelButton } from './PanelButton';
import { RollSource, type RollSourceMode } from './RollSource';

import type { HeroPanelProps } from '@/components/systems/types';
import { useMomentumPanel } from '@/systems/wfrp/hooks/useMomentumPanel';
import { DEFENSIVE_SKILLS } from '@/systems/wfrp/rules/combat/defensive';

const GRAPPLE_CHOICES = ['damage', 'entangle', 'free'] as const;

type Section =
    | 'disengage'
    | 'sprint'
    | 'charge'
    | 'aim'
    | 'defend'
    | 'grapple'
    | 'leadership';

export function MomentumPanel({ hero }: HeroPanelProps) {
    const t = useTranslations('battleWfrp.ui.momentum');

    const panel = useMomentumPanel(hero);

    const [openSections, setOpenSections] = useState<ReadonlySet<Section>>(
        new Set()
    );

    const [sourceMode, setSourceMode] = useState<RollSourceMode>('server');

    if (!panel) return null;

    const { can, act, targets } = panel;

    const source = { value: sourceMode, set: setSourceMode };

    const isOpen = (key: Section) => openSections.has(key);

    const close = (key: Section) =>
        setOpenSections((cur) => {
            const next = new Set(cur);
            next.delete(key);
            return next;
        });

    const toggle = (key: Section) => () =>
        setOpenSections((cur) => {
            const next = new Set(cur);
            if (!next.delete(key)) next.add(key);
            return next;
        });

    const section = (key: Section) => ({
        open: isOpen(key),
        disabled: panel.isPending,
        onToggle: toggle(key),
    });

    const pick = (key: Section, fn: () => void) => () => {
        close(key);
        fn();
    };

    const disengage = (roll?: number) => {
        close('disengage');
        act.disengage(roll);
    };

    return (
        <div className="mt-2 space-y-1.5">
            <div className="text-xs text-hud-soft uppercase">{t('title')}</div>
            {can.disengage && (
                <>
                    <PanelButton
                        disabled={panel.isPending}
                        aria-expanded={isOpen('disengage')}
                        onClick={() =>
                            panel.holds ? disengage() : toggle('disengage')()
                        }
                    >
                        {t(panel.holds ? 'disengageFree' : 'disengage')}
                    </PanelButton>
                    {isOpen('disengage') && !panel.holds && (
                        <RollSource source={source} onRoll={disengage} />
                    )}
                </>
            )}
            {can.run && (
                <PanelButton disabled={panel.isPending} onClick={act.run}>
                    {t('run')}
                </PanelButton>
            )}
            {can.sprint && (
                <ChoiceSection label={t('sprint')} {...section('sprint')}>
                    <RollSource
                        source={source}
                        onRoll={(roll) => {
                            close('sprint');
                            act.sprint(roll);
                        }}
                    />
                </ChoiceSection>
            )}
            {can.charge && targets.charge.length > 0 && (
                <ChoiceSection
                    label={t('charge')}
                    {...section('charge')}
                    choices={targets.charge.map((f) => ({
                        key: f.id,
                        label: f.name,
                        onPick: pick('charge', () => act.charge(f.id)),
                    }))}
                />
            )}
            {can.aim && targets.aim.length > 0 && (
                <ChoiceSection
                    label={t('aim')}
                    {...section('aim')}
                    choices={targets.aim.map((f) => ({
                        key: f.id,
                        label: f.name,
                        onPick: pick('aim', () => act.aim(f.id)),
                    }))}
                />
            )}
            {can.defend && (
                <ChoiceSection
                    label={t('defensive')}
                    {...section('defend')}
                    choices={DEFENSIVE_SKILLS.map((skill) => ({
                        key: skill,
                        label: t(`defensiveSkill.${skill}`),
                        onPick: pick('defend', () => act.defend(skill)),
                    }))}
                />
            )}
            {can.flee && (
                <PanelButton disabled={panel.isPending} onClick={act.flee}>
                    {t('flee')}
                </PanelButton>
            )}
            {can.grapple && (
                <ChoiceSection
                    label={t('grapple')}
                    {...section('grapple')}
                    choices={GRAPPLE_CHOICES.map((choice) => ({
                        key: choice,
                        label: t(`grappleChoice.${choice}`),
                        onPick: pick('grapple', () => act.grapple(choice)),
                    }))}
                />
            )}
            {panel.holds && (
                <>
                    <PanelButton
                        disabled={panel.isPending || panel.blocker !== null}
                        onClick={act.secondAttack}
                    >
                        {t('secondAttack')}
                    </PanelButton>
                    {panel.blocker && (
                        <div className="text-xs text-hud-soft">
                            {t(`reason.${panel.blocker}`)}
                        </div>
                    )}
                    <LeadershipSection
                        panel={panel}
                        open={isOpen('leadership')}
                        onToggle={toggle('leadership')}
                        onDone={() => close('leadership')}
                        source={source}
                    />
                </>
            )}
        </div>
    );
}
