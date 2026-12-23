'use client';

import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import type { WfrpDraftFormState } from '../types';
import { ModePicker, PanelBlock } from './controls';
import { characteristicsOf, isInvalid, skillText } from './helpers';

import './wfrp-quiz.css';
import { SearchInput } from '@/components/common/fields/SearchInput';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import { HudButton } from '@/components/hud';
import { BoardPanel } from '@/components/quiz/board/BoardPanel';
import { BoardSection } from '@/components/quiz/board/BoardSection';
import { CrestIcon } from '@/components/quiz/QuizIcons';
import { useRovingIndex, useSearch } from '@/lib/hooks/common';
import type { CareerData } from '@/systems/wfrp/rules/careers/types';
import { CAREER_ROLLS } from '@/systems/wfrp/rules/creation';

const MODES = ['rolled', 'choice', 'free'] as const;

const searchFields = (c: CareerData) => [c.name, c.class, c.tiers[0]?.name];

interface CareerRow {
    id: string;
    name: string;
    roll?: number;
    /** undefined while the dice spin: the details would give the result away */
    career?: CareerData;
}

export function CareerScreen({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.career');

    const { mode, setMode, rolls, roll, careerId, all } = form.career;

    const search = useSearch(all, searchFields, 0);

    const xp = form.xp?.careerBonus;

    const byId = new Map(all.map((c) => [c.id, c]));

    const { rolling, settled } = form.reveal;

    const rolled = rolls
        .map(
            ({ careerId: id, roll: value }, i): CareerRow => ({
                id,
                roll: value,
                name: String(form.shown(`career${i}`, form.careerName(id))),
                career:
                    rolling && !settled.has(`career${i}`)
                        ? undefined
                        : byId.get(id),
            })
        )
        .filter((r, i, list) =>
            mode === 'rolled'
                ? i === 0
                : list.findIndex((x) => x.id === r.id) === i
        );

    const free = mode === 'free';

    const notes = {
        rolled: t('notes.rolled'),
        choice: t('notes.choice', { count: rolled.length }),
        free: t('notes.free', { count: all.length }),
    };

    return (
        <div className="quiz-board wfrp-board" data-screen="career">
            <div className="quiz-board-main">
                <BoardSection
                    index={1}
                    title={t('modeLabel')}
                    note={t('notes.mode', {
                        count: CAREER_ROLLS[form.canon ? 'canon5e' : 'legacy'],
                    })}
                >
                    <ModePicker
                        id="wfrp-career-mode"
                        label={t('modeLabel')}
                        value={mode}
                        options={MODES.map((m) => ({
                            value: m,
                            label: xp?.[m]
                                ? `${t(`modes.${m}`)} (${t('bonus', { xp: xp[m] })})`
                                : t(`modes.${m}`),
                        }))}
                        onChange={setMode}
                    />
                </BoardSection>
                <BoardSection
                    index={2}
                    title={free ? t('freeTitle') : t('rolledTitle')}
                    note={free || rolls.length ? notes[mode] : ''}
                    invalid={isInvalid(form, 'career')}
                >
                    {free && (
                        <SearchInput
                            label={t('search')}
                            value={search.query.value}
                            onChange={search.query.set}
                        />
                    )}
                    {free && search.isActive && !search.items.length && (
                        <SearchEmptyState
                            query={search.query.value}
                            onClear={() => search.query.set('')}
                        />
                    )}
                    {!free && !rolls.length && (
                        <div className="wfrp-ask">
                            <p>
                                {mode === 'rolled'
                                    ? t('rollFirstRolled')
                                    : t('rollFirst', {
                                          count: CAREER_ROLLS[
                                              form.canon ? 'canon5e' : 'legacy'
                                          ],
                                      })}
                            </p>
                            <HudButton className="quiz-cta" onClick={roll}>
                                <Dices aria-hidden />
                                {t('roll')}
                            </HudButton>
                        </div>
                    )}
                    <CareerRows
                        rows={
                            free
                                ? search.items.map((career) => ({
                                      id: career.id,
                                      name: career.name,
                                      career,
                                  }))
                                : rolled
                        }
                        form={form}
                    />
                </BoardSection>
            </div>
            <CareerPanel
                form={form}
                career={rolling ? undefined : byId.get(careerId ?? '')}
            />
        </div>
    );
}

function CareerRows({
    rows,
    form,
}: {
    rows: CareerRow[];
    form: WfrpDraftFormState;
}) {
    const t = useTranslations('wfrpCreation.career');

    const tg = useTranslations('gameTerms.characteristics');

    const { careerId, pick } = form.career;

    const roving = useRovingIndex({
        count: rows.length,
        active: Math.max(
            0,
            rows.findIndex((r) => r.id === careerId)
        ),
        onMove: (i) => pick(rows[i].id),
        loop: true,
    });

    if (!rows.length) return null;

    return (
        <div
            role="radiogroup"
            aria-label={t('pickLabel')}
            className="wfrp-careers"
            onKeyDown={roving.onKeyDown}
        >
            {rows.map(({ id, name, roll, career }, i) => (
                <HudButton
                    key={id}
                    ref={roving.itemRef(i)}
                    role="radio"
                    aria-checked={id === careerId}
                    tabIndex={roving.tabIndex(i)}
                    className="quiz-row wfrp-career"
                    data-rolled={roll !== undefined || undefined}
                    onClick={() => pick(id)}
                >
                    {roll !== undefined && (
                        <span
                            className="wfrp-roll"
                            title={t('rolledAt', { roll })}
                        >
                            <Dices aria-hidden />
                            {roll}
                        </span>
                    )}
                    <span className="quiz-row-name">
                        <b>{name}</b>
                        {career && (
                            <span className="quiz-row-note">
                                {[career.class, career.tiers[0]?.name]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </span>
                        )}
                    </span>
                    <span className="wfrp-chips">
                        {characteristicsOf(
                            career?.tiers[0]?.characteristics
                        ).map((k) => (
                            <span key={k}>{tg(`${k}.short`)}</span>
                        ))}
                    </span>
                </HudButton>
            ))}
        </div>
    );
}

function CareerPanel({
    form,
    career,
}: {
    form: WfrpDraftFormState;
    career?: CareerData;
}) {
    const t = useTranslations('wfrpCreation.career');

    const tg = useTranslations('gameTerms');

    const tier = career?.tiers[0];

    if (!career || !tier)
        return (
            <BoardPanel
                title={career?.name ?? t('pickLabel')}
                icon={<CrestIcon aria-hidden />}
            >
                <p className="quiz-panel-note">{t('panel.empty')}</p>
            </BoardPanel>
        );

    const blocks = [
        [
            t('panel.characteristics'),
            characteristicsOf(tier.characteristics).map((k) =>
                tg(`characteristics.${k}.label`)
            ),
        ],
        [t('panel.skills'), tier.skills.map((key) => skillText(tg, key))],
        [t('panel.talents'), tier.talents.map(form.talents.names)],
        [
            form.canon ? t('panel.trappings') : t('panel.levelTrappings'),
            tier.trappings,
        ],
    ] satisfies [string, string[]][];

    return (
        <BoardPanel
            title={career.name}
            image={career.icon ?? undefined}
            icon={<CrestIcon aria-hidden />}
            counter={
                tier.status && <span className="quiz-count">{tier.status}</span>
            }
        >
            <p className="quiz-panel-note">
                {[career.class, t('panel.level', { name: tier.name })]
                    .filter(Boolean)
                    .join('. ')}
            </p>
            {blocks.map(
                ([title, items]) =>
                    items.length > 0 && (
                        <PanelBlock key={title} title={title}>
                            {items.join(', ')}
                        </PanelBlock>
                    )
            )}
        </BoardPanel>
    );
}
