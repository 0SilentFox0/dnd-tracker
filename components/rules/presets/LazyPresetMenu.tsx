'use client';

import { useState } from 'react';

import { PresetTrigger } from './PresetTrigger';

import { onDemand } from '@/lib/i18n/scopes/on-demand-messages';

const PresetMenu = onDemand(
    'rulePresets',
    () => import('./PresetMenu').then((m) => m.PresetMenu),
    <PresetTrigger disabled />
);

/** The catalogue and its texts load once the DM asks */
export function LazyPresetMenu() {
    const [asked, setAsked] = useState(false);

    return asked ? (
        <PresetMenu />
    ) : (
        <PresetTrigger aria-haspopup="menu" onClick={() => setAsked(true)} />
    );
}
