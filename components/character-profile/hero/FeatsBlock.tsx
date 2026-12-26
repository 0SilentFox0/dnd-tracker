'use client';

import { useTranslations } from 'next-intl';

import { useProfile } from '../ProfileContext';

import { HudSection } from '@/components/hud/form';
import { HudPill } from '@/components/hud/page';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';
import type { TextRef } from '@/types/text';

export function FeatsBlock() {
    const { sheet } = useProfile();

    const t = useTranslations('characterProfile.feats');

    const tr = useTranslator();

    const show = (ref: TextRef) => translateIssue(tr, ref);

    const choices = sheet.choices;

    if (
        !choices ||
        (choices.feats.length === 0 && choices.options.length === 0)
    )
        return null;

    return (
        <HudSection panel title={t('title')}>
            <ul className="space-y-3 text-base">
                {choices.feats.map((f) => (
                    <li
                        key={f.key}
                        className="flex flex-wrap items-baseline gap-2"
                    >
                        <span className="text-hud-ink">{f.name}</span>
                        <HudPill>{tr(`feats.types.${f.type}`)}</HudPill>
                        <span className="text-sm text-hud-muted">
                            {[f.from, ...f.picks].map(show).join(' · ')}
                        </span>
                    </li>
                ))}
                {choices.options.map((o) => (
                    <li
                        key={`${o.owner}:${o.label}`}
                        className="text-hud-muted"
                    >{`${o.label}: ${o.names.join(', ')}`}</li>
                ))}
            </ul>
        </HudSection>
    );
}
