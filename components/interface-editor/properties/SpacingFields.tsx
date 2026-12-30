'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link2, Link2Off } from 'lucide-react';

import { HudIconButton } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import {
    HUD_MARGIN_MAX,
    HUD_PADDING_MAX,
    type HudKey,
    type HudMargin,
    marginSides,
} from '@/lib/utils/common/hud-layout';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;

export function PxField({
    label,
    value,
    max,
    disabled,
    onCommit,
}: {
    label: string;
    value: number;
    max: number;
    disabled?: boolean;
    onCommit(value: number): void;
}) {
    return (
        <span className="ie-field">
            <BoundedNumberInput
                aria-label={label}
                value={value}
                min={0}
                max={max}
                disabled={disabled}
                onCommit={onCommit}
            />
            <span className="text-hud-muted" aria-hidden>
                px
            </span>
        </span>
    );
}

/** Margins (one number, or each side behind the link button) and padding */
export function SpacingFields<Id extends string>({
    editor,
    id,
}: {
    editor: LayoutEditorOf<Id>;
    id: HudKey<Id>;
}) {
    const t = useTranslations('interfaceEditor.editor');

    const place = editor.draft.blocks[id];

    const [opened, setOpened] = useState(false);

    const sides = marginSides(place?.m);

    const split = opened || Array.isArray(place?.m);

    const space = (spacing: { m?: HudMargin; p?: number }) =>
        editor.edit.space(id, spacing);

    const toggle = () => {
        setOpened(!split);

        if (split) space({ m: sides[0] });
    };

    return (
        <div className="space-y-2 border-t border-hud-faint-deco pt-3">
            <div className="ie-row">
                <span>{t('margins')}</span>
                <div className="flex min-w-0 items-center gap-1">
                    {!split && (
                        <PxField
                            key={id}
                            label={t('margins')}
                            value={sides[0]}
                            max={HUD_MARGIN_MAX}
                            onCommit={(m) => space({ m })}
                        />
                    )}
                    <HudIconButton
                        aria-label={t('sidesLink')}
                        aria-pressed={split}
                        title={t('sidesLink')}
                        className="ml-auto shrink-0"
                        onClick={toggle}
                    >
                        {split ? (
                            <Link2Off className="size-4" aria-hidden />
                        ) : (
                            <Link2 className="size-4" aria-hidden />
                        )}
                    </HudIconButton>
                </div>
            </div>
            {split && (
                <div className="grid grid-cols-2 gap-2">
                    {SIDES.map((side, i) => (
                        <div key={`${id}-${side}`} className="min-w-0 space-y-1">
                            <span className="text-sm text-hud-muted">
                                {t(`side.${side}`)}
                            </span>
                            <PxField
                                label={t('marginSide', {
                                    side: t(`side.${side}`),
                                })}
                                value={sides[i]}
                                max={HUD_MARGIN_MAX}
                                onCommit={(value) => {
                                    const next: HudMargin = [...sides];

                                    next[i] = value;
                                    space({ m: next });
                                }}
                            />
                        </div>
                    ))}
                </div>
            )}
            <div className="ie-row">
                <span>{t('padding')}</span>
                <PxField
                    key={id}
                    label={t('padding')}
                    value={place?.p ?? 0}
                    max={HUD_PADDING_MAX}
                    onCommit={(p) => space({ p })}
                />
            </div>
        </div>
    );
}
