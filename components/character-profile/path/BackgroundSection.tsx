'use client';

import { useTranslations } from 'next-intl';

import { useBackgroundFacts } from '@/components/choices/picker/useBackgroundFacts';
import { EntityIcon } from '@/components/common/entity/EntityIcon';
import { HudPill } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { Disclosure } from '@/components/ui/disclosure';
import { translateIssue } from '@/lib/i18n/translate-issue';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { SheetBackground } from '@/types/choices';

interface BackgroundSectionProps {
    background?: SheetBackground;
    canEdit: boolean;
    onOpen: (pickKey: string) => void;
}

export function BackgroundSection({
    background,
    canEdit,
    onOpen,
}: BackgroundSectionProps) {
    const t = useTranslations('characterProfile.path.background');

    const facts = useBackgroundFacts();

    const tr = useTranslator();

    if (!background) {
        if (!canEdit) return null;

        return (
            <section className="mb-3 flex flex-wrap items-center gap-2 text-sm text-hud-muted">
                <span>{t('none')}</span>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onOpen('background')}
                >
                    {t('pick')}
                </Button>
            </section>
        );
    }

    const {
        name,
        icon,
        description,
        skills,
        tools,
        originFeat,
        equipmentText,
        picks,
        open,
        openKey,
    } = background;

    const lines = [
        ...facts({ skills, tools, originFeatName: originFeat?.name }),
        ...(picks.length > 0
            ? [picks.map((p) => translateIssue(tr, p)).join(' · ')]
            : []),
    ];

    return (
        <section className="ds-panel space-y-3 rounded-xl p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
                <EntityIcon
                    src={icon}
                    name={name}
                    size={40}
                    className="size-10 rounded-lg text-base"
                />
                <h3 className="hud-title mr-auto text-xl text-hud-ink">
                    {t('title', { name })}
                </h3>
                {open > 0 && (
                    <HudPill tone="accent">
                        {t('open', { count: open })}
                    </HudPill>
                )}
                {canEdit && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => onOpen('background')}
                    >
                        {t('change')}
                    </Button>
                )}
                {canEdit && open > 0 && (
                    <Button
                        type="button"
                        size="sm"
                        onClick={() => onOpen(openKey ?? 'background')}
                    >
                        {t('pick')}
                    </Button>
                )}
            </div>
            {description && (
                <Disclosure
                    className="text-base text-hud-muted"
                    summary={t('description')}
                >
                    <p className="mt-1 whitespace-pre-line">{description}</p>
                </Disclosure>
            )}
            <dl className="grid gap-x-6 gap-y-2 border-t border-hud-rule pt-3 text-base sm:grid-cols-[auto_1fr]">
                {lines.map((line) => {
                    const at = line.indexOf(': ');

                    return at > 0 ? (
                        <div key={line} className="contents">
                            <dt className="text-hud-muted">
                                {line.slice(0, at)}
                            </dt>
                            <dd className="text-hud-ink">
                                {line.slice(at + 2)}
                            </dd>
                        </div>
                    ) : (
                        <dd
                            key={line}
                            className="text-hud-accent-fg sm:col-span-2"
                        >
                            {line}
                        </dd>
                    );
                })}
            </dl>
            {equipmentText && (
                <p className="border-t border-hud-rule pt-3 text-sm whitespace-pre-line text-hud-muted">
                    {facts({ skills: [], tools: [], equipmentText })[0]}
                    <br />
                    {t('equipmentNote')}
                </p>
            )}
        </section>
    );
}
