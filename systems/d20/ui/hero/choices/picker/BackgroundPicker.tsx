'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { CustomBackgroundDialog } from './CustomBackgroundDialog';

import { Button } from '@/components/ui/button';
import { summarize } from '@/systems/d20/rules/classes/reference/summary';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { FeatData } from '@/systems/d20/types/choices';
import { ChoiceCard } from '@/systems/d20/ui/hero/choices/picker/ChoiceCard';
import { useBackgroundFacts } from '@/systems/d20/ui/hero/choices/picker/useBackgroundFacts';

interface BackgroundPickerProps {
    backgrounds: BackgroundData[];
    feats: Record<string, FeatData>;
    value: string | null;
    onChange: (id: string | null) => void;
    create?: { campaignId: string };
}

const SHORT_LIST = 4;

export function BackgroundPicker({
    backgrounds,
    feats,
    value,
    onChange,
    create,
}: BackgroundPickerProps) {
    const t = useTranslations('choices');

    const tw = useTranslations('choices.wizard.background.custom');

    const [creating, setCreating] = useState(false);

    const facts = useBackgroundFacts();

    const summaryOf = (b: BackgroundData) =>
        facts({
            skills: b.skillProficiencies,
            tools: b.toolProficiencies,
            originFeatName: b.originFeatId ? feats[b.originFeatId]?.name : null,
        }).join(' · ');

    const details = (b: BackgroundData) =>
        [
            b.description,
            ...facts({
                skills: b.skillProficiencies,
                tools: b.toolProficiencies,
                originFeatName: b.originFeatId
                    ? feats[b.originFeatId]?.name
                    : null,
                equipmentText: b.equipmentText,
            }),
        ]
            .filter(Boolean)
            .join('\n\n');

    return (
        <div className="space-y-3">
            <div
                role="radiogroup"
                aria-label={t('wizard.background.title')}
                className="grid gap-2 sm:grid-cols-2 [&>div]:h-full [&>div>[role=radio]]:h-full"
            >
                {backgrounds.map((b) => (
                    <ChoiceCard
                        key={b.id}
                        control={{
                            role: 'radio',
                            checked: value === b.id,
                            onClick: () => onChange(b.id),
                        }}
                        content={{
                            title: b.name,
                            name: b.name,
                            icon: b.icon,
                            summary: (
                                <span className="line-clamp-2 block min-h-[2lh]">
                                    {summarize(b.description ?? undefined) ||
                                        summaryOf(b)}
                                </span>
                            ),
                            description: () => details(b),
                        }}
                    />
                ))}
            </div>
            {backgrounds.length < SHORT_LIST && (
                <p className="text-sm text-hud-muted">
                    {create ? (
                        <>
                            {tw('importHintDm')}{' '}
                            <Link
                                href={`/campaigns/${create.campaignId}/dm/compendium`}
                                className="underline"
                            >
                                {tw('importLink')}
                            </Link>
                        </>
                    ) : (
                        tw('importHintPlayer')
                    )}
                </p>
            )}
            {create && (
                <>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setCreating(true)}
                    >
                        {tw('button')}
                    </Button>
                    <CustomBackgroundDialog
                        open={creating}
                        onOpenChange={setCreating}
                        campaignId={create.campaignId}
                        onCreated={(b) => onChange(b.id)}
                    />
                </>
            )}
        </div>
    );
}
