'use client';

import { useTranslations } from 'next-intl';

import { SWITCH_ON } from '../shell/switch-on';
import { cellOf, cellsOfPx } from '../stage/stage-math';

import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';

export function GeneralTab<Id extends string>({
    editor,
    id,
}: {
    editor: LayoutEditorOf<Id>;
    /** the selected block */
    id: Id;
}) {
    const t = useTranslations('battleInterface');

    const { view, draft, edit, def } = editor;

    const { registry, toggleBlock } = def.hud;

    const place = draft.blocks[id];

    const px = view.resolved?.placed[id]?.px;

    const cell = cellOf(view.box);

    const { required } = registry.blocks[id];

    const stuck = !place && !toggleBlock(draft.blocks, id, true);

    const sides = [
        ['w', t('editor.width')],
        ['h', t('editor.height')],
    ] as const;

    return (
        <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
                <span className="flex-1">{t('editor.visibility')}</span>
                <Switch
                    aria-label={t('editor.visibility')}
                    checked={!!place}
                    disabled={required || stuck}
                    onCheckedChange={(on) => edit.toggle(id, on)}
                    className={SWITCH_ON}
                />
                <span className="text-hud-muted">
                    {t(place ? 'editor.visible' : 'editor.hidden')}
                </span>
            </div>
            {(required || stuck) && (
                <p className="text-xs text-hud-muted">
                    {t(required ? 'editor.required' : 'editor.noRoom')}
                </p>
            )}
            {place && (
                <div className="space-y-3 border-t border-hud-faint-deco pt-3">
                    <h4 className="hud-label">
                        {t('editor.sizeAndPosition')}
                    </h4>
                    {px ? (
                        sides.map(([side, label]) => (
                            <Label
                                key={side}
                                variant="plain"
                                className="flex items-center gap-2"
                            >
                                <span className="flex-1">{label}</span>
                                <span className="relative">
                                    <BoundedNumberInput
                                        key={`${id}-${side}`}
                                        aria-label={label}
                                        value={Math.round(px[side])}
                                        min={0}
                                        max={Math.round(view.box[side])}
                                        onCommit={(value) =>
                                            edit.resize({
                                                w: place.w,
                                                h: place.h,
                                                [side]: cellsOfPx(
                                                    value,
                                                    cell[side]
                                                ),
                                            })
                                        }
                                        className="w-24 pr-9 text-right"
                                    />
                                    <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-hud-muted">
                                        px
                                    </span>
                                </span>
                            </Label>
                        ))
                    ) : (
                        <p className="text-hud-muted">
                            {t('editor.foldedBlock')}
                        </p>
                    )}
                    <p>
                        {t('editor.zone')}: {t(`zones.${place.z}`)}
                    </p>
                </div>
            )}
        </div>
    );
}
