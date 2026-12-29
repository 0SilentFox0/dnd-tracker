'use client';

import { useTranslations } from 'next-intl';

import { cellOf, cellsOfPx } from '../stage/stage-math';

import { HudButton } from '@/components/hud';
import { BoundedNumberInput } from '@/components/ui/bounded-number-input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { baseOf, type HudKey } from '@/lib/utils/common/hud-layout';

export function GeneralTab<Id extends string>({
    editor,
    id,
    onZone,
    error,
}: {
    editor: LayoutEditorOf<Id>;
    /** the selected block */
    id: HudKey<Id>;
    onZone(): void;
    error?: { side: 'w' | 'h'; text: string } | null;
}) {
    const t = useTranslations('battleInterface');

    const { view, draft, edit, def } = editor;

    const { registry, toggleBlock } = def.hud;

    const place = draft.blocks[id];

    const px = view.resolved?.placed[id]?.px;

    const cell = cellOf(view.box);

    const { required } = registry.blocks[baseOf<Id>(id)];

    const stuck = !place && !toggleBlock(draft.blocks, id, true);

    const sides = [
        ['w', t('editor.width')],
        ['h', t('editor.height')],
    ] as const;

    return (
        <div className="space-y-3 text-base">
            <div className="ie-row">
                <span>{t('editor.visibility')}</span>
                <div className="flex min-w-0 items-center gap-2">
                    <Switch
                        aria-label={t('editor.visibility')}
                        checked={!!place}
                        disabled={required || stuck}
                        onCheckedChange={(on) => edit.toggle(id, on)}
                    />
                    <span className="min-w-0 truncate">
                        {t(place ? 'editor.visible' : 'editor.hidden')}
                    </span>
                </div>
            </div>
            {(required || stuck) && (
                <p className="text-sm text-hud-muted">
                    {t(required ? 'editor.required' : 'editor.noRoom')}
                </p>
            )}
            {place && (
                <div className="space-y-3 border-t border-hud-faint-deco pt-3">
                    <h4 className="font-semibold text-hud-ink">
                        {t('editor.sizeAndPosition')}
                    </h4>
                    {px ? (
                        sides.map(([side, label]) => (
                            <div key={side}>
                            <Label
                                variant="plain"
                                className="ie-row text-base"
                            >
                                <span>{label}</span>
                                <span className="ie-field">
                                    <BoundedNumberInput
                                        key={`${id}-${side}`}
                                        aria-label={label}
                                        value={Math.round(px[side])}
                                        min={0}
                                        max={Math.round(view.box[side])}
                                        onCommit={(value) =>
                                            edit.resize(
                                                {
                                                    [side]: cellsOfPx(
                                                        value,
                                                        cell[side]
                                                    ),
                                                },
                                                side,
                                                id
                                            )
                                        }
                                    />
                                    <span className="text-hud-muted">px</span>
                                </span>
                            </Label>
                            {error?.side === side && (
                                <p
                                    aria-hidden
                                    data-testid="refusal"
                                    className="text-right text-sm text-hud-danger"
                                >
                                    {error.text}
                                </p>
                            )}
                            </div>
                        ))
                    ) : (
                        <p className="text-hud-muted">
                            {t('editor.foldedBlock')}
                        </p>
                    )}
                    <div className="ie-row">
                        <span>{t('editor.zone')}</span>
                        <HudButton
                            aria-label={`${t('editor.zone')}: ${t(`zones.${place.z}`)}`}
                            onClick={onZone}
                            title={t(`zones.${place.z}`)}
                            className="ie-field text-left"
                        >
                            <span className="truncate">
                                {t(`zones.${place.z}`)}
                            </span>
                        </HudButton>
                    </div>
                </div>
            )}
        </div>
    );
}
