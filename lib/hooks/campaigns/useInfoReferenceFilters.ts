'use client';

import { useDeferredValue, useMemo, useState } from 'react';

import type { Translator } from '@/lib/i18n/translator';
import { useTranslator } from '@/lib/i18n/use-translator';
import { ITEM_SET_KEY } from '@/lib/utils/artifacts/item-set-key';
import {
    artifactSearchText,
    classSearchText,
    matchSearch,
    skillSearchText,
    spellSearchText,
} from '@/lib/utils/campaigns/info-reference';
import { spellLabelsOf } from '@/lib/utils/spells/model/labels';
import type {
    ArtifactForReference,
    ClassForReference,
    ReferenceFilters,
    SectionTab,
    SkillForReference,
    SpellForReference,
} from '@/types/info-reference';

interface FilterValues {
    mainSkill: string | null;
    spellLevel: number | null;
    spellGroup: string | null;
    spellType: string | null;
    artifactRarity: string | null;
    artifactSlot: string | null;
    itemSet: string | null;
}

const NO_FILTERS: FilterValues = {
    mainSkill: null,
    spellLevel: null,
    spellGroup: null,
    spellType: null,
    artifactRarity: null,
    artifactSlot: null,
    itemSet: null,
};

function uniqueSorted<T, V extends string | number>(
    items: T[],
    pick: (item: T) => V | null | undefined,
    compare?: (a: V, b: V) => number
): V[] {
    const values = new Set<V>();

    for (const item of items) {
        const value = pick(item);

        if (value !== null && value !== undefined && value !== '')
            values.add(value);
    }

    return [...values].sort(compare);
}

function spellTypeOptions(spells: SpellForReference[], t: Translator) {
    const labels = spellLabelsOf(t);

    const byKey = new Map(
        spells.map((s) => [s.facetKey, labels.targeting(s.targeting)])
    );

    return Array.from(byKey, ([value, label]) => ({ value, label })).sort(
        (a, b) => a.label.localeCompare(b.label)
    );
}

interface ReferenceSource {
    skills: SkillForReference[];
    spells: SpellForReference[];
    artifacts: ArtifactForReference[];
    classes: ClassForReference[] | null;
}

function filterOptions(
    { skills, spells, artifacts }: Omit<ReferenceSource, 'classes'>,
    t: Translator
) {
    const slots = new Map(
        artifacts.map((a) => [a.slot, t(`artifacts.slots.${a.slot}`)])
    );

    return {
        mainSkill: uniqueSorted(skills, (s) => s.mainSkillName),
        spellLevel: uniqueSorted(
            spells,
            (s) => s.level,
            (a, b) => a - b
        ),
        spellGroup: uniqueSorted(spells, (s) => s.groupName),
        spellType: spellTypeOptions(spells, t),
        artifactRarity: uniqueSorted(artifacts, (a) => a.rarity),
        artifactSlot: Array.from(slots, ([value, label]) => ({
            value,
            label,
        })).sort((a, b) => a.label.localeCompare(b.label)),
        itemSet: uniqueSorted(artifacts, (a) => a.setName),
    };
}

const visibleSections = (
    section: SectionTab,
    classMode: boolean
): ReferenceFilters['visible'] => ({
    skills: !classMode && (section === 'all' || section === 'skills'),
    spells: section === 'all' || section === 'spells',
    artifacts: section === 'all' || section === 'artifacts',
    classes: classMode && (section === 'all' || section === 'classes'),
});

function useReferenceResults(
    { skills, spells, artifacts, classes }: ReferenceSource,
    { values, search }: { values: FilterValues; search: string },
    t: Translator
) {
    const skillTexts = useMemo(
        () => new Map(skills.map((s) => [s.id, skillSearchText(s, t)])),
        [skills, t]
    );

    const spellTexts = useMemo(
        () => new Map(spells.map((s) => [s.id, spellSearchText(s, t)])),
        [spells, t]
    );

    const artifactTexts = useMemo(
        () => new Map(artifacts.map((a) => [a.id, artifactSearchText(a, t)])),
        [artifacts, t]
    );

    const classTexts = useMemo(
        () =>
            new Map((classes ?? []).map((c) => [c.id, classSearchText(c, t)])),
        [classes, t]
    );

    const filteredSkills = useMemo(
        () =>
            skills.filter(
                (s) =>
                    matchSearch(skillTexts.get(s.id) ?? '', search) &&
                    (!values.mainSkill || s.mainSkillName === values.mainSkill)
            ),
        [skills, skillTexts, search, values.mainSkill]
    );

    const filteredSpells = useMemo(
        () =>
            spells.filter(
                (s) =>
                    matchSearch(spellTexts.get(s.id) ?? '', search) &&
                    (values.spellLevel == null ||
                        s.level === values.spellLevel) &&
                    (!values.spellGroup || s.groupName === values.spellGroup) &&
                    (!values.spellType || s.facetKey === values.spellType)
            ),
        [
            spells,
            spellTexts,
            search,
            values.spellLevel,
            values.spellGroup,
            values.spellType,
        ]
    );

    const filteredArtifacts = useMemo(
        () =>
            artifacts.filter(
                (a) =>
                    matchSearch(
                        artifactTexts.get(a.id) ?? '',
                        search
                    ) &&
                    (!values.artifactRarity ||
                        a.rarity === values.artifactRarity) &&
                    (!values.artifactSlot || a.slot === values.artifactSlot) &&
                    (!values.itemSet || a.setName === values.itemSet)
            ),
        [
            artifacts,
            artifactTexts,
            search,
            values.artifactRarity,
            values.artifactSlot,
            values.itemSet,
        ]
    );

    const filteredClasses = useMemo(
        () =>
            (classes ?? []).filter((c) =>
                matchSearch(classTexts.get(c.id) ?? '', search)
            ),
        [classes, classTexts, search]
    );

    return {
        filteredSkills,
        filteredSpells,
        filteredArtifacts,
        filteredClasses,
    };
}

export function useInfoReferenceFilters(
    skills: SkillForReference[],
    spells: SpellForReference[],
    artifacts: ArtifactForReference[] = [],
    classes: ClassForReference[] | null = null
) {
    const t = useTranslator();

    const classMode = classes !== null;

    const [searchQuery, setSearchQuery] = useState('');

    const [section, setSection] = useState<SectionTab>('all');

    const [values, setValues] = useState<FilterValues>(NO_FILTERS);

    const [filtersOpen, setFiltersOpen] = useState(false);

    const deferredSearch = useDeferredValue(searchQuery);

    const options = useMemo(
        () => filterOptions({ skills, spells, artifacts }, t),
        [skills, spells, artifacts, t]
    );

    const results = useReferenceResults(
        { skills, spells, artifacts, classes },
        { values, search: deferredSearch },
        t
    );

    const field = <K extends keyof FilterValues>(key: K) => ({
        value: values[key],
        set: (value: FilterValues[K] | null) =>
            setValues((prev) => ({ ...prev, [key]: value })),
    });

    const hasActiveFilters =
        deferredSearch.trim() !== '' ||
        Object.values(values).some((v) => v != null);

    const clearAllFilters = () => {
        setSearchQuery('');
        setValues(NO_FILTERS);
    };

    const visible = visibleSections(section, classMode);

    const classesEmpty = visible.classes && results.filteredClasses.length === 0;

    const skillsEmpty = visible.skills && results.filteredSkills.length === 0;

    const spellsEmpty = visible.spells && results.filteredSpells.length === 0;

    const artifactsEmpty =
        visible.artifacts && results.filteredArtifacts.length === 0;

    const filters: ReferenceFilters = {
        search: { value: searchQuery, set: setSearchQuery },
        section: { value: section, set: setSection },
        panel: { open: filtersOpen, setOpen: setFiltersOpen },
        hasActive: hasActiveFilters,
        classMode,
        clearAll: clearAllFilters,
        visible,
        skill: {
            mainSkill: { ...field('mainSkill'), options: options.mainSkill },
        },
        spell: {
            level: { ...field('spellLevel'), options: options.spellLevel },
            group: { ...field('spellGroup'), options: options.spellGroup },
            type: { ...field('spellType'), options: options.spellType },
        },
        artifact: {
            rarity: {
                ...field('artifactRarity'),
                options: options.artifactRarity,
            },
            slot: { ...field('artifactSlot'), options: options.artifactSlot },
            [ITEM_SET_KEY]: {
                ...field('itemSet'),
                options: options.itemSet,
            },
        },
    };

    return {
        filters,
        results,
        ui: {
            shown: {
                skills: visible.skills && !skillsEmpty,
                spells: visible.spells && !spellsEmpty,
                artifacts: visible.artifacts && !artifactsEmpty,
                classes: visible.classes && !classesEmpty,
            },
            skillsEmpty,
            spellsEmpty,
            artifactsEmpty,
            classesEmpty,
            nothingFound:
                section === 'all' &&
                (!visible.skills || skillsEmpty) &&
                spellsEmpty &&
                artifactsEmpty &&
                (!visible.classes || classesEmpty),
        },
    };
}
