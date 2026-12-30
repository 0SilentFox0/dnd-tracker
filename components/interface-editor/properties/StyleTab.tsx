'use client';

import { type ReactNode, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw } from 'lucide-react';

import { HudSegmented } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import {
    baseOf,
    HUD_AVATARS,
    HUD_BG,
    HUD_FONTS,
    HUD_FRAMES,
    HUD_SCALES,
    HUD_TEXTS,
    type HudKey,
    type HudStyle,
} from '@/lib/utils/common/hud-layout';

const RESET: HudStyle = {
    frame: undefined,
    bg: undefined,
    scale: undefined,
    font: undefined,
    text: undefined,
    avatar: undefined,
};

const FONT_FAMILY: Record<NonNullable<HudStyle['font']>, string> = {
    book: 'var(--font-body)',
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    narrow: '"Oswald", "Arial Narrow", sans-serif',
};

function Field({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="space-y-1">
            <h4 className="text-sm font-semibold text-hud-ink">{label}</h4>
            {children}
        </div>
    );
}

function Percents({
    id,
    label,
    values,
    value,
    onChange,
}: {
    id: string;
    label: string;
    values: readonly number[];
    value: number;
    onChange(value: number): void;
}) {
    return (
        <Field label={label}>
            <HudSegmented
                id={id}
                label={label}
                value={String(value)}
                options={values.map((v) => ({
                    value: String(v),
                    label: `${v}%`,
                }))}
                onValueChange={(v) => onChange(Number(v))}
                classNames={{
                    root: 'grid grid-cols-4 gap-1',
                    item: 'justify-center px-1',
                }}
            />
        </Field>
    );
}

function PortraitField<Id extends string>({
    editor,
    id,
    portrait,
}: {
    editor: LayoutEditorOf<Id>;
    id: HudKey<Id>;
    portrait: 'whole' | 'across';
}) {
    const t = useTranslations('interfaceEditor.editor');

    const short = editor.view.portraitShort(id);

    return (
        <div className="space-y-1">
            <Percents
                id="ie-avatar"
                label={t(portrait === 'whole' ? 'avatarOnly' : 'avatar')}
                values={HUD_AVATARS}
                value={editor.draft.blocks[id]?.s?.avatar ?? 100}
                onChange={(avatar) =>
                    editor.edit.style(id, {
                        avatar: avatar as HudStyle['avatar'],
                        // the portrait is the one size control here, an old whole-block size goes
                        ...(portrait === 'across' && { scale: undefined }),
                    })
                }
            />
            {short && (
                <p role="status" className="text-sm text-hud-muted">
                    {t(`avatarShort.${short}`)}
                </p>
            )}
        </div>
    );
}

function FontField({
    value,
    onChange,
}: {
    value: NonNullable<HudStyle['font']>;
    onChange(font: NonNullable<HudStyle['font']>): void;
}) {
    const t = useTranslations('interfaceEditor.editor');

    return (
        <Field label={t('font')}>
            <HudSegmented
                id="ie-font"
                label={t('font')}
                value={value}
                options={HUD_FONTS.map((font) => ({
                    value: font,
                    label: (
                        <span style={{ fontFamily: FONT_FAMILY[font] }}>
                            {t(`fonts.${font}`)}
                        </span>
                    ),
                }))}
                onValueChange={onChange}
                classNames={{ root: 'ie-tiles', item: 'ie-tile' }}
            />
        </Field>
    );
}

function ResetStyle({
    untouched,
    onReset,
}: {
    untouched: boolean;
    onReset(): void;
}) {
    const t = useTranslations('interfaceEditor.editor');

    return (
        <>
            <Button
                variant="outline"
                size="sm"
                className="w-full"
                disabled={untouched}
                title={untouched ? t('styleUntouched') : undefined}
                onClick={onReset}
            >
                <RotateCcw aria-hidden />
                {t('resetStyle')}
            </Button>
            {untouched && (
                <p className="text-sm text-hud-muted">{t('styleUntouched')}</p>
            )}
        </>
    );
}

/** One undo step per gesture: only its first change is written to the history */
function BgField({
    value,
    disabled,
    note,
    onChange,
}: {
    value: number;
    disabled: boolean;
    note?: ReactNode;
    onChange(bg: number, merge: boolean): void;
}) {
    const t = useTranslations('interfaceEditor.editor');

    const written = useRef(false);

    const end = () => {
        written.current = false;
    };

    return (
        <Field label={t('bg')}>
            <div className="flex items-center gap-2">
                <Slider
                    aria-label={t('bg')}
                    aria-valuetext={`${value}%`}
                    className="flex-1"
                    value={value}
                    min={HUD_BG[0]}
                    max={HUD_BG[HUD_BG.length - 1]}
                    step={10}
                    disabled={disabled}
                    onValueChange={(next) => {
                        onChange(next, written.current);
                        written.current = true;
                    }}
                    onPointerUp={end}
                    onPointerCancel={end}
                    onKeyUp={end}
                    onBlur={end}
                />
                <span className="w-11 text-right text-sm tabular-nums">
                    {value}%
                </span>
            </div>
            {note}
        </Field>
    );
}

export function StyleTab<Id extends string>({
    editor,
    id,
}: {
    editor: LayoutEditorOf<Id>;
    id: HudKey<Id>;
}) {
    const t = useTranslations('interfaceEditor.editor');

    const { draft, edit, def } = editor;

    const place = draft.blocks[id];

    if (!place)
        return <p className="text-sm text-hud-muted">{t('hiddenBlock')}</p>;

    const spec = def.hud.registry.blocks[baseOf<Id>(id)];

    const style = place.s ?? {};

    /** the frame the block has when none is chosen */
    const own = spec.frame ?? (spec.bare ? 'none' : 'ornate');

    const painted = spec.style === 'scale';

    const frame = painted ? null : (style.frame ?? own);

    const noBacking = !!spec.bare && frame === 'none';

    const bg = style.bg ?? 100;

    const set = (patch: HudStyle) => edit.style(id, patch);

    return (
        <div className="space-y-3">
            {painted && (
                <p className="text-sm text-hud-muted">{t('ownPaint')}</p>
            )}
            <Field label={t('frame')}>
                <HudSegmented
                    id="ie-frame"
                    label={t('frame')}
                    value={frame}
                    disabled={painted}
                    options={HUD_FRAMES.map((value) => ({
                        value,
                        label: (
                            <span className="flex flex-col items-center gap-1">
                                <span
                                    className="ie-swatch"
                                    data-swatch={value}
                                    aria-hidden
                                />
                                {t(`frames.${value}`)}
                            </span>
                        ),
                    }))}
                    onValueChange={(value) =>
                        set({ frame: value === own ? undefined : value })
                    }
                    classNames={{ root: 'ie-tiles', item: 'ie-tile' }}
                />
            </Field>
            <BgField
                key={id}
                value={bg}
                disabled={painted || noBacking}
                note={
                    !painted &&
                    noBacking && (
                        <p className="text-sm text-hud-muted">
                            {t('noBacking')}
                        </p>
                    )
                }
                onChange={(value, merge) =>
                    edit.style(id, { bg: value }, merge)
                }
            />
            {spec.portrait !== 'across' && (
                <Percents
                    id="ie-scale"
                    label={t(spec.portrait ? 'scaleWhole' : 'scale')}
                    values={HUD_SCALES}
                    value={style.scale ?? 100}
                    onChange={(scale) =>
                        set({ scale: scale as HudStyle['scale'] })
                    }
                />
            )}
            {spec.portrait && (
                <PortraitField
                    editor={editor}
                    id={id}
                    portrait={spec.portrait}
                />
            )}
            <div className="border-t border-hud-faint-deco" />
            <FontField
                value={style.font ?? 'book'}
                onChange={(font) => set({ font })}
            />
            <Percents
                id="ie-text"
                label={t('textSize')}
                values={HUD_TEXTS}
                value={style.text ?? 100}
                onChange={(text) => set({ text: text as HudStyle['text'] })}
            />
            <ResetStyle untouched={!place.s} onReset={() => set(RESET)} />
        </div>
    );
}
