'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';

import { ProfileFooter } from './ProfileFooter';
import {
    ProfileModsSection,
    ProfileNumbers,
    ProfileTalentsSection,
    SkillPicksSection,
} from './SpeciesProfileSections';
import { ProfileTables } from './SpeciesProfileTables';
import { TalentChoicesEditor } from './TalentChoicesEditor';

import { useContentSave, useUnsavedChangesGuard } from '@/lib/hooks/common';
import { fieldFingerprint, useFeats } from '@/lib/hooks/systems-kit';
import { jsonEqual } from '@/lib/utils/common/stable-stringify';
import {
    parseProfile,
    SpeciesProfileSchema,
} from '@/systems/wfrp/rules/public';
import { useCareers } from '@/systems/wfrpcareers/hooks/public';
import {
    useRaceProfiles,
    useSaveRaceProfile,
} from '@/systems/wfrpcreation/hooks';
import type { SpeciesProfile } from '@/systems/wfrpcreation/rules';

const TABLE_ERRORS: Record<string, 'tableAscending' | 'tableEnd'> = {
    'creation.tableAscending': 'tableAscending',
    'creation.tableEnd': 'tableEnd',
};

const toOptions = (rows: { id: string; name: string }[] = []) =>
    rows.map((r) => ({ value: r.id, label: r.name }));

export function SpeciesProfileEditor({
    campaignId,
    raceId,
}: {
    campaignId: string;
    raceId: string;
}) {
    const t = useTranslations('wfrpCreation.editor');

    const profiles = useRaceProfiles(campaignId);

    const careers = useCareers(campaignId);

    const feats = useFeats(campaignId);

    const save = useSaveRaceProfile(campaignId);

    // `over`: the stored profile the edit was made from, what a save is compared with
    const [draft, setDraft] = useState<{
        data: SpeciesProfile;
        over: SpeciesProfile;
    }>();

    const [sent, setSent] = useState<SpeciesProfile>();

    const contentSave = useContentSave();

    const stored = useMemo(
        () =>
            parseProfile(
                profiles.data?.find((p) => p.raceId === raceId)?.profile
            ),
        [profiles.data, raceId]
    );

    const saved = !!sent && jsonEqual(sent, draft?.data ?? stored);

    useUnsavedChangesGuard(
        !!draft && !saved && !jsonEqual(draft.data, stored)
    );

    if (profiles.isPending)
        return (
            <p role="status" className="text-sm text-hud-muted">
                {t('loading')}
            </p>
        );

    const profile = draft?.data ?? stored;

    const edit = (patch: Partial<SpeciesProfile>) =>
        setDraft((prev) => ({
            data: { ...profile, ...patch },
            over: prev?.over ?? stored,
        }));

    const parsed = SpeciesProfileSchema.safeParse(profile);

    const issues = parsed.success ? [] : parsed.error.issues;

    const tableError = (table: 'careerTable' | 'randomTalents') => {
        const issue = issues.find((i) => i.path[0] === table);

        return issue
            ? t(`errors.${TABLE_ERRORS[issue.message] ?? 'invalid'}`)
            : undefined;
    };

    const careerOptions = toOptions(careers.data);

    const featOptions = toOptions(feats.data);

    const featNames = (id: string) =>
        feats.data?.find((f) => f.id === id)?.name ?? id;

    const submit = async () => {
        try {
            const result = await contentSave(
                {
                    profile: parsed.data as SpeciesProfile,
                    _base: {
                        profile: fieldFingerprint(draft?.over ?? stored),
                    },
                },
                async ({ profile: next, _base }) =>
                    next
                        ? save.mutateAsync({
                              raceId,
                              profile: { ...next, _base },
                          })
                        : null,
                undefined,
                () => t('title')
            );

            if (!result) return;

            // theirs was chosen: the edit is given up for the stored profile
            if (!result.saved) {
                await profiles.refetch();
                setDraft(undefined);

                return;
            }

            const over = result.saved.profile;

            setSent(profile);
            setDraft((now) => now && { data: now.data, over });
        } catch {
            // the footer shows the refusal from the state of the request
        }
    };

    return (
        <section
            aria-label={t('title')}
            className="space-y-4 rounded-lg border border-hud-line p-3"
        >
            <div>
                <h2 className="hud-sc text-sm tracking-[.06em] text-hud-ink">
                    {t('title')}
                </h2>
                <p className="text-sm text-hud-muted">{t('hint')}</p>
            </div>
            <ProfileModsSection profile={profile} edit={edit} />
            <ProfileNumbers profile={profile} edit={edit} />
            <SkillPicksSection profile={profile} edit={edit} />
            <ProfileTalentsSection
                profile={profile}
                edit={edit}
                featNames={featNames}
                featOptions={featOptions}
            />
            <TalentChoicesEditor
                groups={profile.talentChoices ?? []}
                options={featOptions}
                onChange={(groups) =>
                    edit({ talentChoices: groups.length ? groups : undefined })
                }
            />
            <ProfileTables
                profile={profile}
                edit={edit}
                careerOptions={careerOptions}
                featOptions={featOptions}
                tableError={tableError}
            />
            <ProfileFooter
                showInvalid={
                    issues.length > 0 &&
                    !tableError('careerTable') &&
                    !tableError('randomTalents')
                }
                error={save.error ?? (profiles.data ? null : profiles.error)}
                // without the stored profile a save would put the defaults over it
                canSave={parsed.success && !!profiles.data}
                pending={save.isPending}
                saved={saved}
                onSave={() => void submit()}
            />
        </section>
    );
}
