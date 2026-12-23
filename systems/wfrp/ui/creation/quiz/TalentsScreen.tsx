'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Dices } from 'lucide-react';

import type { WfrpDraftFormState } from '../types';
import { isInvalid } from './helpers';

import './wfrp-quiz.css';
import { HudButton } from '@/components/hud';
import { MagicSwirlIcon } from '@/components/hud/icons/battle/game';
import { BoardEmpty } from '@/components/quiz/board/BoardEmpty';
import { BoardCounter } from '@/components/quiz/board/BoardPanel';
import { BoardSection } from '@/components/quiz/board/BoardSection';
import { useRovingIndex } from '@/lib/hooks/common';

interface Part {
    id: string;
    title: string;
    note: ReactNode;
    invalid?: boolean;
    body: ReactNode;
}

export function TalentsScreen({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.talents');

    const { talents, canon } = form;

    const { fixed, count, rolled, roll, names } = talents;

    const groups = canon?.speciesTalents.groups ?? [];

    const picked = canon?.speciesTalents.picked ?? [];

    const ofCareer = canon?.careerTalent;

    const parts: Part[] = [];

    if (fixed.length)
        parts.push({
            id: 'fixed',
            title: t('fixed'),
            note: t('fixedNote'),
            body: <TalentNames names={fixed.map(names)} />,
        });

    if (groups.length)
        parts.push({
            id: 'choice',
            title: t('choice'),
            note: (
                <BoardCounter
                    picked={groups.filter((_, i) => picked[i]).length}
                    target={groups.length}
                />
            ),
            invalid: isInvalid(form, 'speciesTalents'),
            body: groups.map((ids, i) => {
                const label = t('group', { n: i + 1, total: groups.length });

                return (
                    <div key={ids.join()} className="quiz-rows">
                        <p className="quiz-rows-title" aria-hidden>
                            {label}
                        </p>
                        <TalentRadios
                            label={label}
                            ids={ids}
                            value={picked[i]}
                            names={names}
                            onPick={(id) => canon?.speciesTalents.set(i, id)}
                        />
                    </div>
                );
            }),
        });

    if (count > 0)
        parts.push({
            id: 'random',
            title: t('random', { count }),
            note: rolled.length ? t('randomNote') : '',
            invalid: isInvalid(form, 'randomTalents'),
            body: rolled.length ? (
                <TalentNames
                    names={rolled.map((id, i) =>
                        String(form.shown(`talent${i}`, names(id)))
                    )}
                />
            ) : (
                <div className="wfrp-ask">
                    <p>{t('rollFirst')}</p>
                    <HudButton className="quiz-cta" onClick={roll}>
                        <Dices aria-hidden />
                        {t('roll')}
                    </HudButton>
                </div>
            ),
        });

    const needsCareer = !!canon && !form.career.careerId;

    if (!parts.length && !needsCareer && !ofCareer?.options.length)
        return (
            <BoardEmpty
                icon={MagicSwirlIcon}
                title={t('none.title')}
                text={t('none.text')}
            />
        );

    return (
        <div className="quiz-board wfrp-board" data-screen="pairs">
            {parts.length > 0 && (
                <div className="quiz-board-main">
                    {parts.map(({ id, body, ...section }, i) => (
                        <BoardSection key={id} index={i + 1} {...section}>
                            {body}
                        </BoardSection>
                    ))}
                </div>
            )}
            {needsCareer && (
                <div className="quiz-board-main">
                    <BoardEmpty
                        icon={MagicSwirlIcon}
                        title={t('noCareer.title')}
                        text={t('noCareer.text')}
                    />
                </div>
            )}
            {!!ofCareer?.options.length && (
                <div className="quiz-board-main">
                    <BoardSection
                        index={parts.length + 1}
                        title={t('career')}
                        note={t('careerNote')}
                        invalid={isInvalid(form, 'careerTalent')}
                    >
                        <TalentRadios
                            label={t('career')}
                            ids={ofCareer.options}
                            value={ofCareer.picked}
                            names={names}
                            onPick={ofCareer.set}
                        />
                    </BoardSection>
                </div>
            )}
        </div>
    );
}

function TalentNames({ names }: { names: string[] }) {
    return (
        <ul className="wfrp-list wfrp-pairs">
            {names.map((name, i) => (
                <li key={i} className="wfrp-item">
                    {name}
                </li>
            ))}
        </ul>
    );
}

interface TalentRadiosProps {
    label: string;
    ids: string[];
    value?: string;
    names: (id: string) => string;
    onPick: (id: string) => void;
}

function TalentRadios({ label, ids, value, names, onPick }: TalentRadiosProps) {
    const roving = useRovingIndex({
        count: ids.length,
        active: Math.max(0, ids.indexOf(value ?? '')),
        onMove: (i) => onPick(ids[i]),
        loop: true,
    });

    return (
        <div
            role="radiogroup"
            aria-label={label}
            className="wfrp-list wfrp-pairs"
            onKeyDown={roving.onKeyDown}
        >
            {ids.map((id, i) => (
                <HudButton
                    key={id}
                    ref={roving.itemRef(i)}
                    role="radio"
                    aria-checked={id === value}
                    tabIndex={roving.tabIndex(i)}
                    className="quiz-row wfrp-pick"
                    onClick={() => onPick(id)}
                >
                    {names(id)}
                </HudButton>
            ))}
        </div>
    );
}
