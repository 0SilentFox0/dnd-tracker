'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { MapPin, Music, Swords } from 'lucide-react';

import { RevealSettings } from '../rows/RevealSettings';
import { AddLine } from './AddLine';
import { IconPicker } from './IconPicker';
import { type SectionPicker, SectionPickers } from './SectionPickers';
import { SectionSlides } from './SectionSlides';

import { BattleChip } from '@/components/scenario/chips/BattleChip';
import { MarkerChip } from '@/components/scenario/chips/MarkerChip';
import { SectionTrackChip } from '@/components/scenario/chips/SectionTrackChip';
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
} from '@/types/campaign/scenario';

type SetContent = (fn: (c: ScenarioContent) => ScenarioContent) => void;

type FieldProps = {
    campaignId: string;
    section: ScenarioSection;
    setContent: SetContent;
    /** No free row to bind to: nothing to add. */
    onAdd?: () => void;
};

function BattleField({
    campaignId,
    section: s,
    setContent,
    onAdd,
}: FieldProps) {
    const t = useTranslations('scenario.bindings');

    return (
        <div className="sd-field">
            <span className="sd-field-label">{t('battle')}</span>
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
            {onAdd && (
                <AddLine
                    icon={Swords}
                    label={t('bindBattle')}
                    onClick={onAdd}
                />
            )}
        </div>
    );
}

function PlaceField({ campaignId, section: s, setContent, onAdd }: FieldProps) {
    const t = useTranslations('scenario.bindings');

    return (
        <div className="sd-field">
            <span className="sd-field-label">{t('marker')}</span>
            {s.marker && (
                <MarkerChip
                    campaignId={campaignId}
                    marker={s.marker}
                    onRemove={() =>
                        setContent((c) => setSectionMarker(c, s.id, undefined))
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
            {onAdd && (
                <AddLine
                    icon={MapPin}
                    label={t('bindMarker')}
                    onClick={onAdd}
                />
            )}
        </div>
    );
}

export function SectionPanel({
    campaignId,
    page,
    target,
    setContent,
}: {
    campaignId: string;
    page: Pick<ScenarioPage, 'id' | 'kind'>;
    target: { section: ScenarioSection; number: string; rowId: string | null };
    setContent: SetContent;
}) {
    const t = useTranslations('scenario');

    const td = useTranslations('scenarioDesk.inspector');

    const [picking, setPicking] = useState<SectionPicker | null>(null);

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
                    <AddLine
                        icon={Music}
                        label={t('sectionHeader.bindTrack')}
                        onClick={() => setPicking('track')}
                    />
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
            <BattleField
                campaignId={campaignId}
                section={s}
                setContent={setContent}
                onAdd={battleRow ? () => setPicking('battle') : undefined}
            />
            <PlaceField
                campaignId={campaignId}
                section={s}
                setContent={setContent}
                onAdd={
                    !s.marker || markerRow
                        ? () => setPicking('marker')
                        : undefined
                }
            />
            {page.kind === 'hero' && (
                <div className="sd-field">
                    <RevealSettings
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
            <SectionPickers
                campaignId={campaignId}
                trackId={s.trackId}
                open={picking}
                onClose={() => setPicking(null)}
                onPick={{
                    track: (trackId) =>
                        setContent((c) => setSectionTrack(c, s.id, trackId)),
                    battle: (battleId) =>
                        battleRow &&
                        setContent((c) =>
                            setRowBattle(c, s.id, battleRow, battleId)
                        ),
                    marker: (marker) =>
                        setContent((c) =>
                            s.marker && markerRow
                                ? setRowMarker(c, s.id, markerRow, marker)
                                : setSectionMarker(c, s.id, marker)
                        ),
                }}
            />
        </div>
    );
}
