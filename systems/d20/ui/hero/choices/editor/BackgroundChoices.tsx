'use client';

import { useTranslations } from 'next-intl';

import { BackgroundField } from './BackgroundField';
import { ChoicePickers, type EditorView } from './ChoicePickers';

import { HudButton } from '@/components/hud';
import { HudSection } from '@/components/hud/form';
import { useTranslator } from '@/lib/hooks/systems-kit';
import { isChoiceOpen } from '@/systems/d20/rules/choices/count';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import { issueFor } from '@/systems/d20/ui/hero/choices/picker/picker-context';

function BackgroundDetails({
    background,
    state: { data, set },
}: {
    background: BackgroundData;
    state: EditorView['state'];
}) {
    const t = useTranslations('choices');

    const tg = useTranslator('gameTerms');

    return (
        <>
            {background.description && (
                <p className="text-sm whitespace-pre-line">
                    {background.description}
                </p>
            )}
            <p>
                {background.skillProficiencies
                    .map((s) => tg(`dndSkills.${s}`))
                    .join(', ')}
            </p>
            <p>{background.toolProficiencies.join(', ')}</p>
            {background.equipmentText && (
                <p className="text-sm whitespace-pre-line">
                    {background.equipmentText}
                </p>
            )}
            {data.feats.some((f) => f.source === 'origin') && (
                <div role="alert" className="text-sm text-hud-danger">
                    {t('editor.originFirst')}
                    <HudButton
                        type="button"
                        className="ml-2 underline"
                        onClick={() =>
                            set({
                                ...data,
                                feats: data.feats.filter(
                                    (f) => f.source !== 'origin'
                                ),
                            })
                        }
                    >
                        {t('editor.replaceOrigin')}
                    </HudButton>
                </div>
            )}
        </>
    );
}

export function BackgroundChoices({
    view: { state, refs, hero, issues, heroCtx },
    background,
}: {
    view: EditorView;
    background: BackgroundData | null | undefined;
}) {
    const t = useTranslations('choices');

    const { data, set } = state;

    const feat = background?.originFeatId
        ? refs.featsById[background.originFeatId]
        : null;

    const issue = issueFor(issues, 'backgroundId');

    return (
        <HudSection title={t('editor.background')}>
            <BackgroundField
                state={state}
                backgrounds={Object.values(refs.backgroundsById ?? {})}
            />
            {background && (
                <div className="space-y-3">
                    <BackgroundDetails background={background} state={state} />
                    <ChoicePickers
                        defs={background.choices.filter((c) =>
                            isChoiceOpen(c, hero.level, 'background')
                        )}
                        picks={data.backgroundChoices ?? {}}
                        ctx={heroCtx}
                        issues={issues}
                        path="backgroundChoices"
                        onPicks={(backgroundChoices) =>
                            set({ ...data, backgroundChoices })
                        }
                    />
                    {feat && (
                        <div className="space-y-3">
                            <p className="hud-sc">
                                {t('editor.backgroundFeat', {
                                    name: feat.name,
                                })}
                            </p>
                            <ChoicePickers
                                defs={feat.choices}
                                picks={data.backgroundFeatPicks ?? {}}
                                ctx={heroCtx}
                                issues={issues}
                                path="backgroundFeatPicks"
                                onPicks={(backgroundFeatPicks) =>
                                    set({ ...data, backgroundFeatPicks })
                                }
                            />
                        </div>
                    )}
                </div>
            )}
            {issue && <p role="alert">{issue}</p>}
        </HudSection>
    );
}
