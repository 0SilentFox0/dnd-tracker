'use client';

import { useTranslations } from 'next-intl';

import { CalibrationSurface } from './CalibrationSurface';
import { NudgePad } from './NudgePad';

import { OnboardingHint } from '@/components/onboarding/OnboardingHint';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { Slider } from '@/components/ui/slider';
import {
    type BattleMapEditor,
    useCalibrationView,
    useGridCalibration,
} from '@/lib/hooks/battles';

const MAX_N = 20;

export function GridCalibration({ editor }: { editor: BattleMapEditor }) {
    const t = useTranslations('battleSetup.map.calibration');

    const { imageSrc } = editor.state;

    const calibration = useGridCalibration(editor);

    const { state, actions } = calibration;

    const { zoom, setZoom, grid, handlers } = useCalibrationView(
        editor,
        calibration
    );

    const { image, mode, draft, preview } = state;

    const dialogOpen = mode === 'rect' && !!image && !!grid;

    return (
        <div className="space-y-2">
            <OnboardingHint id="dm.grid-calibration" />
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>{t('title')}</Label>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!image || mode !== 'off'}
                    onClick={actions.start}
                >
                    {t('start')}
                </Button>
            </div>
            <Presence show={dialogOpen}>
                {(open) =>
                    image &&
                    grid && (
                        <ResponsiveDialog
                            open={open}
                            onOpenChange={(open) => !open && actions.cancel()}
                            title={t('title')}
                            description={t('instructions')}
                            className="max-w-5xl"
                            footer={
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={actions.cancel}
                                    >
                                        {t('cancel')}
                                    </Button>
                                    <Button
                                        type="button"
                                        disabled={!preview}
                                        onClick={actions.commit}
                                    >
                                        {t('apply')}
                                    </Button>
                                </>
                            }
                        >
                            <div className="space-y-3 overflow-y-auto px-4 pb-2 sm:px-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Label
                                        htmlFor="map-calibration-n"
                                        className="text-xs"
                                    >
                                        {t('squareN')}
                                    </Label>
                                    <BoundedNumberInput
                                        id="map-calibration-n"
                                        className="w-16"
                                        value={state.n}
                                        min={1}
                                        max={MAX_N}
                                        onCommit={actions.setN}
                                    />
                                </div>
                                <div className="max-h-[68dvh] overflow-auto rounded-lg p-2">
                                    <CalibrationSurface
                                        image={image}
                                        imageSrc={imageSrc}
                                        grid={grid}
                                        draft={draft}
                                        opacity={state.previewOpacity}
                                        zoom={zoom}
                                        handlers={handlers}
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="map-calibration-zoom">
                                        {t('zoom', { value: zoom })}
                                    </Label>
                                    <Slider
                                        id="map-calibration-zoom"
                                        min={1}
                                        max={4}
                                        step={0.25}
                                        value={zoom}
                                        onValueChange={(v) => setZoom(v)}
                                        className="w-full accent-hud-accent"
                                    />
                                </div>
                                <div>
                                    <Label htmlFor="map-calibration-opacity">
                                        {t('previewOpacity')}
                                    </Label>
                                    <Slider
                                        id="map-calibration-opacity"
                                        min={0.1}
                                        max={1}
                                        step={0.05}
                                        value={state.previewOpacity}
                                        onValueChange={(v) =>
                                            actions.setPreviewOpacity(v)
                                        }
                                        className="w-full accent-hud-accent"
                                    />
                                </div>
                            </div>
                        </ResponsiveDialog>
                    )
                }
            </Presence>
            <NudgePad canNudge={state.canNudge} onNudge={actions.nudge} />
        </div>
    );
}
