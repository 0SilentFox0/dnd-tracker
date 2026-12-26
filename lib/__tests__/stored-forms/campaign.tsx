import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { expect } from 'vitest';

import { db, type Row, type StoredForm, writeRow } from './harness';

import { useCampaignSettingsForm } from '@/lib/hooks/campaigns/useCampaignSettingsForm';
import { updateTrackSchema } from '@/lib/schemas/campaign/music';
import { updateCampaignSettings } from '@/lib/server/campaigns/action-service/settings';
import { updateCharacterSchema } from '@/lib/server/characters/core/input/update-character-schema';
import { buildTrackPatch, trackToDraft } from '@/lib/utils/audio/track-edit';
import {
    changedCharacterFields,
    characterToFormData,
} from '@/lib/utils/characters/character-form';
import { parseRules } from '@/lib/utils/rules/schema';
import { draftFields } from '@/systems/d20/server/draft/draft-data';
import { draftInitial } from '@/systems/d20/server/draft/draft-initial';
import { draftSchema } from '@/systems/d20/server/draft/draft-schema';
import type { SpeciesProfile } from '@/systems/wfrp/rules/public';
import {
    listRaceProfiles,
    saveRaceProfile,
} from '@/systems/wfrpcreation/server/race-profile';
import { raceProfileSaveHandler } from '@/systems/wfrpcreation/server/race-profile-routes';
import { SpeciesProfileEditor } from '@/systems/wfrpcreation/ui/SpeciesProfileEditor';

/** What the mocked campaign and profile mutations of the open form were given */
export const campaignSent: unknown[] = [];

export const loadedProfile = { data: undefined as unknown };

const campaign: Row = {
    name: 'Ashan',
    description: 'Long war',
    coverImage: 'data:image/png;base64,AAAA',
    maxLevel: 20,
    allowPlayerEdit: true,
    critChoiceByDm: false,
    acquaintancesEnabled: true,
    mapLibraryEnabled: true,
    status: 'active',
    members: [],
};

const settingsForm: StoredForm = {
    name: 'campaign settings',
    endpoints: ['campaigns/[id] PATCH'],
    rows: {
        rich: campaign,
        old: {
            ...campaign,
            name: ' Ashan ',
            description: null,
            coverImage: null,
            maxLevel: 40,
            status: 'paused',
        },
    },
    save: async (row, edit) => {
        campaignSent.length = 0;

        const { members: _, ...settings } = row;

        const { result } = renderHook(() =>
            useCampaignSettingsForm('c1', settings as never, () => {})
        );

        if (edit) act(() => result.current.set('allowPlayerEdit', false));

        act(() => result.current.save());
        cleanup();

        return [...campaignSent];
    },
    store: async (row, body) => {
        db.row = row;

        await updateCampaignSettings(
            {
                campaignId: 'c1',
                userId: 'dm',
                isDM: true,
                via: 'session',
                scopes: null,
            },
            body
        );

        return db.row;
    },
    edit: () => ({ allowPlayerEdit: false }),
};

const hero: Row = {
    id: 'h1',
    type: 'player',
    controlledBy: 'u1',
    name: 'Isabel',
    level: 5,
    class: 'Paladin',
    subclass: 'Devotion',
    race: 'Human',
    subrace: 'Imperial',
    alignment: 'Lawful Good',
    background: 'Noble',
    avatar: 'https://cdn.test/isabel.webp',
    strength: 16,
    dexterity: 10,
    constitution: 14,
    intelligence: 8,
    wisdom: 12,
    charisma: 17,
    armorClass: 0,
    initiative: 2,
    speed: 0,
    morale: -2,
    minTargets: 1,
    maxTargets: 2,
    savingThrows: { wisdom: true },
    skills: { insight: 'proficient' },
    spellSlots: { '1': { max: 4, current: 1 } },
    knownSpells: ['s1'],
    languages: ['Common'],
    proficiencies: { weapons: ['martial'] },
    immunities: ['fear'],
};

const heroForm: StoredForm = {
    name: 'DM hero editor',
    endpoints: ['campaigns/[id]/characters/[characterId] PATCH'],
    rows: {
        rich: hero,
        old: {
            id: 'h2',
            type: 'retired',
            name: 'Old hero',
            level: 40,
            race: 'Gone race',
            strength: 45,
            initiative: 99,
            skills: { gone: 'master' },
        },
    },
    save: async (row, edit) => {
        const seed = characterToFormData(row as never);

        const next = edit
            ? { ...seed, basicInfo: { ...seed.basicInfo, name: 'Renamed' } }
            : characterToFormData(row as never);

        const body = changedCharacterFields(seed, next);

        return Object.keys(body).length ? [body] : [];
    },
    store: (row, body) => writeRow(row, updateCharacterSchema.parse(body)),
    edit: () => ({ name: 'Renamed' }),
};

const profile = {
    mods: { ws: 10, bs: -10 },
    move: 3,
    fate: 0,
    fortune: 2,
    extraWounds: 1,
    talents: ['feat1'],
    talentChoices: [['feat2', 'feat3']],
    randomTalentCount: 1,
    randomTalents: [{ max: 100, featId: 'feat4' }],
    careerTable: [{ max: 100, careerId: 'career1' }],
    skillPicks: { count: 0, options: [] },
    languages: [],
};

async function saveProfile(row: Row, edit?: boolean) {
    campaignSent.length = 0;
    db.row = { id: 'r1', profile: row.profile };
    loadedProfile.data = await listRaceProfiles('c1');

    render(<SpeciesProfileEditor campaignId="c1" raceId="r1" />);

    if (edit) {
        const move = screen.getByRole('textbox', {
            name: 'wfrpCreation.editor.move',
        });

        fireEvent.change(move, { target: { value: '6' } });
        fireEvent.blur(move);
    }

    fireEvent.click(
        screen.getByRole('button', { name: 'wfrpCreation.editor.save' })
    );
    cleanup();

    return [...campaignSent];
}

const speciesForm: StoredForm = {
    name: 'WFRP species profile',
    // saved through the system action route of the campaign
    endpoints: [],
    rows: {
        rich: { profile },
        'key of a gone release': { profile: { ...profile, sizeClass: 'big' } },
        'one value out of range': { profile: { ...profile, extraWounds: 9 } },
    },
    save: saveProfile,
    readAs: (row) => {
        const { sizeClass: _, ...known } = row.profile as Row;

        return {
            profile: {
                ...known,
                ...((known.extraWounds as number) > 3 && { extraWounds: 0 }),
            },
        };
    },
    store: async (row, body) => {
        db.row = row;

        const { raceId, profile: sent } = body as {
            raceId: string;
            profile: unknown;
        };

        const { _base, ...next } = raceProfileSaveHandler.schema!.parse(
            sent
        ) as SpeciesProfile & { _base?: Record<string, string> };

        // a save with nobody else editing must not be refused as a conflict
        expect(_base).toBeDefined();

        await saveRaceProfile('c1', raceId, next, _base);

        return db.row;
    },
    edit: (row) => ({
        profile: { ...(row.profile as Row), move: 6 },
    }),
};

const track: Row = {
    id: 't1',
    campaignId: 'c1',
    kind: 'youtube',
    title: 'Battle: Orcs',
    category: 'War',
    youtubeId: 'dQw4w9WgXcQ',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    durationSec: 212,
    isFavorite: true,
};

const trackForm: StoredForm = {
    name: 'music track',
    // served by the content resource factory
    endpoints: ['campaigns/[id]/tracks/[trackId] PATCH'],
    rows: {
        rich: track,
        old: {
            ...track,
            title: ' Tavern - Fire ',
            category: null,
            durationSec: null,
        },
        uploaded: { ...track, kind: 'file', youtubeId: null, category: null },
    },
    save: async (row, edit) => {
        const draft = trackToDraft(row as never);

        const built = buildTrackPatch(row as never, {
            ...draft,
            ...(edit && { durationSec: '100' }),
        });

        if (!built.ok) throw new Error(JSON.stringify(built.error));

        return Object.keys(built.patch).length ? [built.patch] : [];
    },
    store: (row, body) => writeRow(row, updateTrackSchema.parse(body)),
    edit: () => ({ durationSec: 100 }),
};

const rules = parseRules({ system: { key: 'dnd5e' } });

const draft: Row = {
    campaignId: 'c1',
    name: 'Nia',
    race: 'Elf',
    class: 'Rogue',
    archetype: 'ranged',
    alignment: 'Neutral',
    background: 'Thief',
    primaryAbility: 'dexterity',
    strength: 8,
    dexterity: 15,
    constitution: 14,
    intelligence: 12,
    wisdom: 13,
    charisma: 10,
    // the copy of the scores every write of a draft keeps
    characteristics: {
        strength: 8,
        dexterity: 15,
        constitution: 14,
        intelligence: 12,
        wisdom: 13,
        charisma: 10,
    },
    raceChoices: {},
    feats: [],
    classes: [],
    skills: {},
    goals: [
        { id: 'g1', text: 'Find home', kind: 'main', completed: true },
        { id: 'g2', text: 'Old debt' },
        { id: 'g3', text: 'From the DM', author: 'dm' },
    ],
};

/** The player draft of a system without classes: identity, scores and goals */
const draftForm: StoredForm = {
    name: 'd20 player draft',
    endpoints: ['campaigns/[id]/characters/[characterId]/draft PATCH'],
    rows: {
        rich: draft,
        old: {
            ...draft,
            alignment: null,
            background: null,
            primaryAbility: null,
            goals: null,
        },
    },
    save: async (row, edit) => {
        const values = await draftInitial(row as never, rules);

        return [{ ...values, ...(edit && { name: 'Nya' }) }];
    },
    store: (row, body) =>
        writeRow(
            row,
            draftFields(draftSchema.parse(body), rules, row.goals) as Row
        ),
    edit: () => ({ name: 'Nya' }),
    // a hero with no goals is read as an empty list
    view: (row) => ({ ...row, goals: row.goals ?? [] }),
};

export const CAMPAIGN_FORMS = [
    settingsForm,
    heroForm,
    speciesForm,
    trackForm,
    draftForm,
];
