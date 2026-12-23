'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin, Music, Swords } from 'lucide-react';

import { BattlePickerDialog } from '../dialogs/BattlePickerDialog';
import { SectionTrackDialog } from '../dialogs/SectionTrackDialog';
import { RevealSettings } from '../rows/RevealSettings';
import { IconPicker } from './IconPicker';
import { SectionSlides } from './SectionSlides';

import { HudButton } from '@/components/hud';
import { BattleChip } from '@/components/scenario/chips/BattleChip';
import { MarkerChip } from '@/components/scenario/chips/MarkerChip';
import { SectionTrackChip } from '@/components/scenario/chips/SectionTrackChip';
import { Presence } from '@/components/ui/presence';
import { MarkerPickerDialog } from '@/components/world/nav/MarkerPickerDialog';
import {
    bindTargetRow,
    setRowBattle,
    setRowMarker,
    setRowSlide,
    setSectionMarker,
    setSectionTrack,
    updateSection,
} from '@/lib/utils/scenario/structure';
import type {
    ScenarioContent,
    ScenarioPage,
    ScenarioSection,
} from '@/types/scenario';

export function SectionPanel({
    campaignId,
    page,
    target,
    setContent,
}: {
    campaignId: string;
    page: Pick<ScenarioPage, 'id' | 'kind'>;
    target: { section: ScenarioSection; number: string; rowId: string | null };
    setContent: (fn: (c: ScenarioContent) => ScenarioContent) => void;
}) {
    const t = useTranslations('scenario');

    const td = useTranslations('scenarioDesk.inspector');

    const [picking, setPicking] = useState<
        'track' | 'battle' | 'marker' | null
    >(null);

    const { section: s, number, rowId } = target;

    const battleRow = bindTargetRow(s, rowId, 'battleId');

    // the section holds one place; further ones go to its rows
    const markerRow = bindTargetRow(s, rowId, 'marker');

    return (
        <div className="sd-panel">
            <div className="sd-ph">
                <h2>{td('section', { n: number })}</h2>
            </div>
            <div className="sd-field">
                <IconPicker
                    value={s.icon}
                    onChange={(icon) =>
                        setContent((c) => updateSection(c, s.id, { icon }))
                    }
                />
            </div>
            <div className="sd-field">
                <span className="sd-field-label">{t('sectionTrack.pick')}</span>
                {s.trackId ? (
                    <SectionTrackChip
                        campaignId={campaignId}
                        trackId={s.trackId}
                        onReplace={() => setPicking('track')}
                        onRemove={() =>
                            setContent((c) =>
                                setSectionTrack(c, s.id, undefined)
                            )
                        }
                    />
                ) : (
                    <HudButton
                        type="button"
                        className="sd-addline sd-field-add"
                        onClick={() => setPicking('track')}
                    >
                        <Music className="size-4" aria-hidden />
                        {t('sectionHeader.bindTrack')}
                    </HudButton>
                )}
            </div>
            <div className="sd-field">
                <span className="sd-field-label">{td('slides')}</span>
                <SectionSlides
                    campaignId={campaignId}
                    pageId={page.id}
                    section={s}
                    rowId={rowId}
                    onBind={(row, slide) =>
                        setContent((c) => setRowSlide(c, s.id, row, slide))
                    }
                />
            </div>
            <div className="sd-field">
                <span className="sd-field-label">{t('bindings.battle')}</span>
                {s.rows.map(
                    (r) =>
                        r.battleId && (
                            <BattleChip
                                key={r.id}
                                campaignId={campaignId}
                                battleId={r.battleId}
                                onRemove={() =>
                                    setContent((c) =>
                                        setRowBattle(c, s.id, r.id, undefined)
                                    )
                                }
                            />
                        )
                )}
                {battleRow && (
                    <HudButton
                        type="button"
                        className="sd-addline sd-field-add"
                        onClick={() => setPicking('battle')}
                    >
                        <Swords className="size-4" aria-hidden />
                        {t('bindings.bindBattle')}
                    </HudButton>
                )}
            </div>
            <div className="sd-field">
                <span className="sd-field-label">{t('bindings.marker')}</span>
                {s.marker && (
                    <MarkerChip
                        campaignId={campaignId}
                        marker={s.marker}
                        onRemove={() =>
                            setContent((c) =>
                                setSectionMarker(c, s.id, undefined)
                            )
                        }
                    />
                )}
                {s.rows.map(
                    (r) =>
                        r.marker && (
                            <MarkerChip
                                key={r.id}
                                campaignId={campaignId}
                                marker={r.marker}
                                onRemove={() =>
                                    setContent((c) =>
                                        setRowMarker(c, s.id, r.id, undefined)
                                    )
                                }
                            />
                        )
                )}
                {(!s.marker || markerRow) && (
                    <HudButton
                        type="button"
                        className="sd-addline sd-field-add"
                        onClick={() => setPicking('marker')}
                    >
                        <MapPin className="size-4" aria-hidden />
                        {t('bindings.bindMarker')}
                    </HudButton>
                )}
            </div>
            {page.kind === 'hero' && (
                <div className="sd-field">
                    <RevealSettings
                        key={JSON.stringify(s.reveal ?? null)}
                        campaignId={campaignId}
                        rule={s.reveal}
                        revealed={!!s.revealedAt}
                        onChange={(reveal) =>
                            setContent((c) =>
                                updateSection(c, s.id, { reveal })
                            )
                        }
                        onToggleRevealed={() =>
                            setContent((c) =>
                                updateSection(c, s.id, {
                                    revealedAt: s.revealedAt
                                        ? null
                                        : new Date().toISOString(),
                                })
                            )
                        }
                    />
                </div>
            )}
            <Presence show={picking === 'track'}>
                {(open) => (
                    <SectionTrackDialog
                        campaignId={campaignId}
                        value={s.trackId}
                        open={open}
                        onOpenChange={(v) => !v && setPicking(null)}
                        onPick={(trackId) =>
                            setContent((c) =>
                                setSectionTrack(c, s.id, trackId)
                            )
                        }
                    />
                )}
            </Presence>
            <Presence show={picking === 'battle'}>
                {(open) => (
                    <BattlePickerDialog
                        campaignId={campaignId}
                        open={open}
                        onOpenChange={(v) => !v && setPicking(null)}
                        onPick={(battleId) =>
                            battleRow &&
                            setContent((c) =>
                                setRowBattle(c, s.id, battleRow, battleId)
                            )
                        }
                    />
                )}
            </Presence>
            <Presence show={picking === 'marker'}>
                {(open) => (
                    <MarkerPickerDialog
                        campaignId={campaignId}
                        open={open}
                        onOpenChange={(v) => !v && setPicking(null)}
                        onPick={(marker) =>
                            setContent((c) =>
                                s.marker && markerRow
                                    ? setRowMarker(c, s.id, markerRow, marker)
                                    : setSectionMarker(c, s.id, marker)
                            )
                        }
                    />
                )}
            </Presence>
        </div>
    );
}
