'use client';

import { useTranslations } from 'next-intl';

import '@/components/systems/install';
import { LoadingState } from '@/components/common/states';
import { DiceImageField } from '@/components/dice-style/DiceImageField';
import { DicePreview } from '@/components/dice-style/DicePreview';
import { FaceColors } from '@/components/dice-style/FaceColors';
import { MaterialPicker } from '@/components/dice-style/MaterialPicker';
import { PresetGrid } from '@/components/dice-style/PresetGrid';
import { HudFormPage, HudSection } from '@/components/hud/form';
import { Button } from '@/components/ui/button';
import { CLASSIC_DICE_STYLE } from '@/lib/constants/dice-style';
import {
    useDiceStyle,
    useDiceStyleDraft,
    useResetDiceStyle,
    useSaveDiceStyle,
} from '@/lib/hooks/account';
import type { DiceStyle } from '@/types/dice-style';

function DiceStyleForm({ initial }: { initial: DiceStyle }) {
    const t = useTranslations('diceStyle');

    const { draft, dirty, actions } = useDiceStyleDraft(initial);

    const saving = useSaveDiceStyle();

    const resetting = useResetDiceStyle();

    const onSave = async () => {
        try {
            await saving.save(draft);
            actions.reset(draft);
        } catch {
            // surfaced through saving.error
        }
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
                    <span className="rounded-md border border-hud-line px-3 py-1.5">
                        {t('subtitle')}
                    </span>
                ),
            }}
            className="max-w-[75rem]"
            actions={
                <>
                    <Button
                        type="button"
                        variant="ghost"
                        disabled={resetting.isPending}
                        onClick={() => void onReset()}
                    >
                        {t('actions.reset')}
                    </Button>
                    <Button
                        type="button"
                        disabled={!dirty || saving.isPending}
                        onClick={() => void onSave()}
                    >
                        {saving.isPending
                            ? t('actions.saving')
                            : t('actions.save')}
                    </Button>
                </>
            }
        >
            <div className="space-y-6">
                <DicePreview draft={draft} />
                <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
                    <div className="space-y-6">
                        <HudSection title={t('presets.label')}>
                            <PresetGrid
                                value={draft.preset}
                                onPick={actions.pickPreset}
                            />
                        </HudSection>
                        <HudSection title={t('material.label')}>
                            <MaterialPicker
                                value={draft.material}
                                onChange={actions.setMaterial}
                            />
                        </HudSection>
                    </div>
                    <div className="space-y-6">
                        <HudSection title={t('colors.title')}>
                            <FaceColors draft={draft} actions={actions} />
                        </HudSection>
                        <DiceImageField draft={draft} actions={actions} />
                    </div>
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
