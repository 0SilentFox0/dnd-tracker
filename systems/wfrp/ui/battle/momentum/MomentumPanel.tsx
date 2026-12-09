'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { ChoiceSection } from './ChoiceSection';
import { DisengageSection } from './DisengageSection';
import { HoldsSection } from './HoldsSection';
import { PanelButton } from './PanelButton';
import { RollSource, type RollSourceMode } from './RollSource';
import { useOpenSections } from './useOpenSections';

import type { HeroPanelProps } from '@/components/systems/types';
import { useMomentumPanel } from '@/systems/wfrp/hooks/useMomentumPanel';
import { DEFENSIVE_SKILLS } from '@/systems/wfrp/rules/combat/defensive';

const GRAPPLE_CHOICES = ['damage', 'entangle', 'free'] as const;

type Section =
    | 'disengage'
    | 'sprint'
    | 'charge'
    | 'aim'
    | 'distract'
    | 'inFight'
    | 'defend'
    | 'grapple'
    | 'leadership';

export function MomentumPanel({ hero }: HeroPanelProps) {
    const t = useTranslations('battleWfrp.ui.momentum');

    const panel = useMomentumPanel(hero);

    const { isOpen, close, toggle } = useOpenSections<Section>();

    const [sourceMode, setSourceMode] = useState<RollSourceMode>('server');

    const [allyId, setAllyId] = useState('');

    if (!panel) return null;

    const { can, act, targets } = panel;

    const source = { value: sourceMode, set: setSourceMode };

    const ally = { value: allyId, set: setAllyId };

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
                <DisengageSection
                    panel={panel}
                    open={isOpen('disengage')}
                    onToggle={toggle('disengage')}
                    onRoll={disengage}
                    source={source}
                />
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
            {can.distract && targets.distract.length > 0 && (
                <ChoiceSection
                    label={t('distract')}
                    {...section('distract')}
                    choices={targets.distract.map((f) => ({
                        key: f.id,
                        label: f.name,
                        onPick: pick('distract', () => act.distract(f.id)),
                    }))}
                />
            )}
            {can.inFight && targets.inFight.length > 0 && (
                <ChoiceSection
                    label={t('inFight')}
                    {...section('inFight')}
                    choices={targets.inFight.map((f) => ({
                        key: f.id,
                        label: f.name,
                        onPick: pick('inFight', () => act.inFight(f.id)),
                    }))}
                />
            )}
            {can.leaveFight && (
                <PanelButton disabled={panel.isPending} onClick={act.leaveFight}>
                    {t('leaveFight')}
                </PanelButton>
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
                <HoldsSection
                    panel={panel}
                    leadershipOpen={isOpen('leadership')}
                    onToggleLeadership={toggle('leadership')}
                    onLeadershipDone={() => close('leadership')}
                    source={source}
                    ally={ally}
                />
            )}
        </div>
    );
}
