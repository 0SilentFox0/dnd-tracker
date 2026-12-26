'use client';

import { useTranslations } from 'next-intl';

import '@/components/systems/install';
import { FeatureLock } from '@/components/billing/FeatureLock';
import { LoadingState } from '@/components/common/states';
import { DiceImageField } from '@/components/dice-style/DiceImageField';
import { DicePreview } from '@/components/dice-style/DicePreview';
import { FaceColors } from '@/components/dice-style/FaceColors';
import { MaterialPicker } from '@/components/dice-style/MaterialPicker';
import { PresetGrid } from '@/components/dice-style/PresetGrid';
import { HudFormPage, HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { SaveButton } from '@/components/ui/save-button';
import { CLASSIC_DICE_STYLE } from '@/lib/constants/media/dice-style';
import {
    useDiceStyle,
    useDiceStyleDraft,
    useResetDiceStyle,
    useSaveDiceStyle,
} from '@/lib/hooks/account';
import { usePlanFeature } from '@/lib/hooks/billing';
import { useSaveStatus, useUnsavedChangesGuard } from '@/lib/hooks/common';
import type { DiceStyle } from '@/types/media/dice-style';

function DiceStyleForm({ initial }: { initial: DiceStyle }) {
    const t = useTranslations('diceStyle');

    const { draft, dirty, actions } = useDiceStyleDraft(initial);

    const saving = useSaveDiceStyle();

    const saveStatus = useSaveStatus();

    const resetting = useResetDiceStyle();

    const custom = usePlanFeature('customDice');

    useUnsavedChangesGuard(dirty);

    const onSave = async () => {
        const ok = await saveStatus.track(() => saving.save(draft));

        if (ok) actions.reset(draft);
    };

    const onReset = async () => {
        try {
            await resetting.reset();
            actions.reset(CLASSIC_DICE_STYLE);
        } catch {
            // surfaced through resetting.error
        }
    };

    return (
        <HudFormPage
            header={{
                title: t('title'),
                aside: (
                    <span className="gold-plaque hud-body inline-block px-8 py-2 text-base text-hud-accent-fg">
                        <span>{t('subtitle')}</span>
                    </span>
                ),
            }}
            options={{ flat: true }}
            className="dice-page max-w-none sm:border sm:border-hud-accent-2/40 sm:p-12 [&_h1]:!text-3xl [&_header]:!px-0 [&_header]:py-0 [&>.hud-form-actions]:mt-8 [&>.hud-form-actions]:items-center [&>.hud-form-actions]:gap-6 [&>.hud-form-actions]:!p-0 [&>.hud-form-head]:mb-8"
            actions={
                <>
                    <Button
                        type="button"
                        variant="ghost"
                        className="hud-body text-base text-hud-accent-fg"
                        disabled={resetting.isPending}
                        onClick={() => void onReset()}
                    >
                        {t('actions.reset')}
                    </Button>
                    <SaveButton
                        type="button"
                        size="lg"
                        className="gold-inner hud-sc min-w-52 rounded-lg bg-gradient-to-b from-hud-accent-fg to-hud-accent-2 text-xl disabled:opacity-50"
                        status={saveStatus.status}
                        dirty={dirty}
                        label={t('actions.save')}
                        onClick={() => void onSave()}
                    />
                </>
            }
        >
            <div className="space-y-10">
                <DicePreview draft={draft} />
                <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[1.3fr_1fr]">
                    <div className="space-y-6">
                        <HudSection title={t('presets.label')}>
                            <PresetGrid
                                value={draft.preset}
                                onPick={actions.pickPreset}
                            />
                        </HudSection>
                    </div>
                    <FeatureLock locked={!custom.allowed}>
                        <div className="space-y-6">
                            <HudSection title={t('colors.title')}>
                                <FaceColors draft={draft} actions={actions} />
                            </HudSection>
                            <HudSection title={t('material.label')}>
                                <MaterialPicker
                                    value={draft.material}
                                    onChange={actions.setMaterial}
                                />
                            </HudSection>
                            <DiceImageField draft={draft} actions={actions} />
                        </div>
                    </FeatureLock>
                </div>
                {(saving.error || resetting.error) && (
                    <p role="alert" className="text-sm text-destructive">
                        {t(
                            saving.error
                                ? 'actions.saveError'
                                : 'actions.resetError'
                        )}
                    </p>
                )}
            </div>
        </HudFormPage>
    );
}

export function DiceStyleClient() {
    const { style, isLoading } = useDiceStyle();

    if (isLoading) return <LoadingState />;

    return <DiceStyleForm initial={style} />;
}
