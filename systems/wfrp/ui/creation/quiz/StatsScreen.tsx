'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import type { WfrpDraftFormState } from '../types';
import { ModePicker, PointStepper } from './controls';
import { isInvalid } from './helpers';

import './wfrp-quiz.css';
import { HudButton } from '@/components/hud';
import { BoardSection } from '@/components/quiz/board/BoardSection';
import { FREE_POINT_MIN } from '@/systems/wfrp/rules/advancement/rules';
import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/keys';
import { STAT_FLOOR } from '@/systems/wfrp/rules/creation';

const MODES = ['rolled', 'rearranged', 'free'] as const;

const sum = (values: (number | undefined)[]) =>
    values.reduce<number>((a, b) => a + (b ?? 0), 0);

/** "20 + 5 + 13 + 2": the base, then every part that is not zero */
const breakdown = (parts: number[]) =>
    parts
        .filter((n) => n !== 0)
        .reduce(
            (text, n) => `${text} ${n < 0 ? '−' : '+'} ${Math.abs(n)}`,
            String(STAT_FLOOR)
        );

export function StatsScreen({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.stats');

    const tc = useTranslations('wfrpCreation.canon');

    const tg = useTranslations('gameTerms.characteristics');

    const { mode, setMode, rolls, roll, arranged, swap } = form.stats;

    const { points, setPoint, budget, freeMax } = form.stats;

    const [picked, setPicked] = useState<number | null>(null);

    const xp = form.xp?.statBonus;

    const free = mode === 'free';

    const values = free ? points : mode === 'rearranged' ? arranged : rolls;

    const ready = values.length === CHARACTERISTIC_KEYS.length;

    const bonus = form.canon?.distribution;

    const cap = ready && bonus?.keys.length ? bonus.cap : 0;

    const spent = sum(Object.values(bonus?.values ?? {}));

    const swappable = mode === 'rearranged' && ready;

    const clickCard = (i: number) => {
        if (picked !== null && picked !== i) swap(picked, i);

        setPicked(picked === null ? i : null);
    };

    const notes = {
        rolled: form.canon ? t('notes.rolledCanon') : t('notes.rolled'),
        rearranged: t('notes.rearranged'),
        free: (
            <span role="status">
                {t('budget', { spent: sum(points), budget })}
            </span>
        ),
    };

    return (
        <div className="wfrp-stats">
            <BoardSection index={1} title={t('modeLabel')} note={notes[mode]}>
                <div className="wfrp-bar">
                    <ModePicker
                        id="wfrp-stats-mode"
                        label={t('modeLabel')}
                        value={mode}
                        options={MODES.map((m) => ({
                            value: m,
                            label: xp?.[m]
                                ? `${t(`modes.${m}`)} (${t('bonus', { xp: xp[m] })})`
                                : t(`modes.${m}`),
                        }))}
                        onChange={(m) => {
                            setPicked(null);
                            setMode(m);
                        }}
                    />
                    {!ready && (
                        <HudButton className="quiz-cta" onClick={roll}>
                            <Dices aria-hidden />
                            {t('roll')}
                        </HudButton>
                    )}
                </div>
            </BoardSection>
            <BoardSection
                index={2}
                title={t('title')}
                invalid={isInvalid(form, 'stats')}
                note={
                    <>
                        {form.canon?.fateBonus && (
                            <span role="status">{tc('fateBonus')}</span>
                        )}
                        {swappable && (
                            <span>
                                {picked === null
                                    ? t('swapFirst')
                                    : t('swapSecond')}
                            </span>
                        )}
                        {cap > 0 && (
                            <span
                                className="quiz-count"
                                data-done={spent === cap}
                                data-over={spent > cap || undefined}
                            >
                                {t('careerBonus', { spent, cap })}
                            </span>
                        )}
                    </>
                }
            >
                <ul className="wfrp-grid">
                    {CHARACTERISTIC_KEYS.map((key, i) => {
                        const name = tg(`${key}.label`);

                        const own = cap > 0 && !!bonus?.keys.includes(key);

                        const extra = bonus?.values[key] ?? 0;

                        const parts = [
                            form.profile?.mods[key] ?? 0,
                            Number(form.shown(`stat${i}`, values[i] ?? 0)),
                            extra,
                        ];

                        const body = (
                            <>
                                <span className="wfrp-stat-name">{name}</span>
                                <span className="wfrp-stat-total">
                                    {ready ? STAT_FLOOR + sum(parts) : '—'}
                                </span>
                                <span className="wfrp-stat-sum">
                                    {ready ? breakdown(parts) : t('pending')}
                                </span>
                            </>
                        );

                        return (
                            <li
                                key={key}
                                className="wfrp-stat"
                                data-own={own || undefined}
                            >
                                {swappable ? (
                                    <HudButton
                                        className="wfrp-stat-main"
                                        aria-pressed={picked === i}
                                        onClick={() => clickCard(i)}
                                    >
                                        {body}
                                    </HudButton>
                                ) : (
                                    <div className="wfrp-stat-main">{body}</div>
                                )}
                                {free && (
                                    <PointStepper
                                        label={name}
                                        value={points[i]}
                                        min={FREE_POINT_MIN}
                                        max={freeMax}
                                        onStep={(d) => setPoint(i, points[i] + d)}
                                    />
                                )}
                                {own && bonus && (
                                    <PointStepper
                                        plus
                                        label={name}
                                        value={extra}
                                        min={0}
                                        max={extra + cap - spent}
                                        onStep={(d) => bonus.step(key, d, cap)}
                                    />
                                )}
                            </li>
                        );
                    })}
                </ul>
            </BoardSection>
        </div>
    );
}
