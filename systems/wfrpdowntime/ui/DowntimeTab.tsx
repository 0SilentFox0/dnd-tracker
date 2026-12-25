'use client';

import { type AilmentDraft } from './AilmentsEditor';
import { AilmentsSection } from './AilmentsSection';
import {
    CanonEndeavourSection,
    SingleEndeavourSection,
} from './EndeavourSections';
import { SummarySection } from './SummarySection';

import { useProfile } from '@/components/character-profile/ProfileContext';
import { LoadingState } from '@/components/common/states';
import { CharacterType } from '@/lib/constants/characters';
import { useKeptDraft } from '@/lib/hooks/common';
import {
    useCampaignRules,
    useCharacter,
    useCharacters,
} from '@/lib/hooks/systems-kit';
import {
    editionOf,
    readCharacteristics,
    SHEET_SLOT,
} from '@/systems/wfrp/rules/public';
import { useDowntime } from '@/systems/wfrpdowntime/hooks';
import type { Endeavour } from '@/systems/wfrpdowntime/rules/types';

type Draft = {
    endeavour?: Endeavour;
    endeavours?: Endeavour[];
    ailments?: AilmentDraft[];
};

export function DowntimeTab() {
    const { campaignId, characterId, sheet } = useProfile();

    const character = useCharacter(campaignId, characterId);

    const players = useCharacters(campaignId, { type: CharacterType.PLAYER });

    const save = useDowntime(campaignId, characterId);

    const rules = useCampaignRules(campaignId).data;

    const canon = editionOf(rules).downtimeModel === 'canon5e';

    const [draft, setDraft] = useKeptDraft<Draft>('downtime', {}, (d) =>
        Object.values(d).some((part) => part !== undefined)
    );

    if (!character.data) return <LoadingState />;

    const isDM = sheet.viewer.isDM;

    const state = readCharacteristics(character.data).downtime ?? {
        ailments: [],
    };

    const endeavour = 'endeavour' in draft ? draft.endeavour : state.endeavour;

    const stored =
        state.endeavours ?? (state.endeavour ? [state.endeavour] : []);

    const slots = draft.endeavours ?? stored;

    const setSlots = (next: Endeavour[]) =>
        setDraft((d) => ({ ...d, endeavours: next }));

    const ailments = draft.ailments ?? state.ailments;

    const patients = (players.data ?? [])
        .filter((c) => c.id !== characterId)
        .map((c) => ({ id: c.id, name: c.name }));

    const skills = SHEET_SLOT.read(sheet.systemSlot)?.skills ?? [];

    const send = (
        body: {
            endeavour: Endeavour | null;
            endeavours?: Endeavour[];
            ailments?: AilmentDraft[];
        },
        covered: (keyof Draft)[] = ['endeavour', 'endeavours', 'ailments']
    ) => {
        const sent = draft;

        // a part edited again while the save was on its way stays a draft
        void save.mutateOk(body).then(
            (ok) =>
                ok &&
                setDraft((d) => {
                    const left = { ...d };

                    for (const part of covered)
                        if (left[part] === sent[part]) delete left[part];

                    return left;
                })
        );
    };

    return (
        <div className="px-3 py-3">
            {canon ? (
                <CanonEndeavourSection
                    slots={slots}
                    setSlots={setSlots}
                    patients={patients}
                    skills={skills}
                    pending={save.isPending}
                    training={state.training}
                    onSave={() =>
                        send({
                            endeavour: slots[0] ?? null,
                            endeavours: slots,
                            ...(draft.ailments
                                ? { ailments: draft.ailments }
                                : {}),
                        })
                    }
                />
            ) : (
                <SingleEndeavourSection
                    endeavour={endeavour}
                    onChange={(e) => setDraft((d) => ({ ...d, endeavour: e }))}
                    picker={{ patients, skills }}
                    pending={save.isPending}
                    training={state.training}
                    onSave={() =>
                        send({
                            endeavour: endeavour ?? null,
                            ...(draft.ailments
                                ? { ailments: draft.ailments }
                                : {}),
                        })
                    }
                    clear={{
                        enabled: !!state.endeavour,
                        onClick: () =>
                            send({ endeavour: null }, [
                                'endeavour',
                                'endeavours',
                            ]),
                    }}
                />
            )}
            <AilmentsSection
                value={ailments}
                editable={isDM}
                dirty={!!draft.ailments}
                pending={save.isPending}
                onChange={(a) => setDraft((d) => ({ ...d, ailments: a }))}
                onSave={() =>
                    send(
                        {
                            endeavour: state.endeavour ?? null,
                            ...(state.endeavours
                                ? { endeavours: state.endeavours }
                                : {}),
                            ailments: draft.ailments,
                        },
                        ['ailments']
                    )
                }
            />
            <SummarySection summary={state.lastPeriod?.summary} />
        </div>
    );
}
