'use client';

import { useTranslations } from 'next-intl';

import type { WfrpDraftFormState } from '../types';
import { PanelBlock } from './controls';
import { isInvalid, skillText } from './helpers';

import './wfrp-quiz.css';
import { EmptyState, LoadingState } from '@/components/common/states';
import { BoardPanel } from '@/components/quiz/board/BoardPanel';
import { BoardSection } from '@/components/quiz/board/BoardSection';
import { NameQuestion } from '@/components/quiz/NameQuestion';
import { HeroIcon } from '@/components/quiz/QuizIcons';
import { TileQuestion } from '@/components/quiz/TileQuestion';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import { useConfirm } from '@/lib/hooks/common';
import { signedDelta } from '@/lib/utils/common/format';
import { CHARACTERISTIC_KEYS } from '@/systems/wfrp/rules/characteristics/keys';
import { LANGUAGE_PURCHASES } from '@/systems/wfrp/rules/creation';

/** Every species at once: two rows, three when there are many */
const columnsFor = (count: number) =>
    count <= 4 ? 2 : Math.max(3, Math.ceil(count / (count > 8 ? 3 : 2)));

export function SpeciesScreen({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.species');

    const ti = useTranslations('wfrpCreation.identity');

    const confirm = useConfirm();

    const { data, selected, select, hasRolls, loading } = form.species;

    const { identity, dm } = form;

    if (loading) return <LoadingState label={t('loading')} />;

    if (!data.length)
        return (
            <EmptyState
                title={t('notReadyTitle')}
                description={t('notReadyBody')}
            />
        );

    const pick = async (id: string) => {
        if (id === selected) return;

        if (
            hasRolls &&
            !(await confirm({
                title: t('change.title'),
                description: t('change.body'),
                confirmLabel: t('change.confirm'),
                destructive: true,
            }))
        )
            return;

        select(id);
    };

    return (
        <div className="quiz-board wfrp-board">
            <div className="quiz-board-main">
                <BoardSection
                    index={1}
                    title={ti('name')}
                    note=""
                    invalid={isInvalid(form, 'name')}
                >
                    <NameQuestion
                        value={identity.values.name}
                        onChange={(name) => identity.set({ name })}
                        invalid={isInvalid(form, 'name')}
                        maxLength={100}
                        labels={{
                            placeholder: ti('name'),
                            hint: ti('namePlaceholder'),
                            generate: '',
                        }}
                    />
                </BoardSection>
                {dm?.needsPlayer && (
                    <BoardSection
                        index={2}
                        title={ti('player')}
                        note=""
                        invalid={isInvalid(form, 'player')}
                    >
                        <SelectField
                            aria-label={ti('player')}
                            value={dm.ownerId}
                            onValueChange={dm.setOwnerId}
                            placeholder={ti('playerPlaceholder')}
                            options={dm.members.map((m) => ({
                                value: m.id,
                                label: m.email
                                    ? `${m.displayName} (${m.email})`
                                    : m.displayName,
                            }))}
                            required
                            triggerClassName="w-full"
                        />
                    </BoardSection>
                )}
                <BoardSection
                    index={dm?.needsPlayer ? 3 : 2}
                    title={t('title')}
                    note={t('note')}
                >
                    <TileQuestion
                        tiles={data.map(({ race }) => ({
                            id: race.id,
                            label: race.name,
                            image: race.icon ?? undefined,
                        }))}
                        value={selected ?? null}
                        onPick={(id) => void pick(id)}
                        columns={columnsFor(data.length)}
                        labels={{ group: t('title'), empty: '' }}
                    />
                </BoardSection>
            </div>
            <SpeciesPanel form={form} />
        </div>
    );
}

function SpeciesPanel({ form }: { form: WfrpDraftFormState }) {
    const t = useTranslations('wfrpCreation.species');

    const tc = useTranslations('wfrpCreation.canon');

    const tg = useTranslations('gameTerms');

    const { canon, profile } = form;

    const race = form.species.data.find(
        (s) => s.race.id === form.species.selected
    )?.race;

    if (!race || !profile) return null;

    const facts = [
        [t('facts.move'), profile.move],
        [t('facts.fate'), profile.fate],
        [t('facts.fortune'), profile.fortune],
        [t('facts.wounds'), profile.extraWounds],
    ].filter((f): f is [string, number] => f[1] !== undefined);

    const mods = CHARACTERISTIC_KEYS.filter((k) => profile.mods[k]).map(
        (k) =>
            `${signedDelta(profile.mods[k] ?? 0)} ${tg(`characteristics.${k}.label`)}`
    );

    const languages = canon?.speciesSkills.languages ?? [];

    return (
        <BoardPanel
            title={race.name}
            image={race.icon ?? undefined}
            icon={<HeroIcon aria-hidden />}
        >
            <dl className="wfrp-facts">
                {facts.map(([label, value]) => (
                    <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                    </div>
                ))}
            </dl>
            <PanelBlock title={t('bonuses')}>
                {mods.length ? mods.join(', ') : t('noMods')}
            </PanelBlock>
            {profile.talents.length > 0 && (
                <PanelBlock title={t('fixedTalents')}>
                    {profile.talents.map(form.talents.names).join(', ')}
                </PanelBlock>
            )}
            {canon && languages.length > 0 && (
                <PanelBlock
                    title={t('languages', {
                        points: LANGUAGE_PURCHASES * canon.step,
                    })}
                >
                    {languages.map((key) => skillText(tg, key)).join(', ')}
                </PanelBlock>
            )}
            {canon && (
                <SwitchField
                    id="wfrp-species-rolled"
                    className="wfrp-switch"
                    label={tc('speciesRolled')}
                    checked={canon.speciesRolled}
                    onCheckedChange={canon.setSpeciesRolled}
                />
            )}
        </BoardPanel>
    );
}
