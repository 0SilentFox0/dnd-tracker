import { describe, expect, it } from 'vitest';

import { AbilitySchema } from '@/lib/utils/abilities/schema';
import { HEROES, packAbilities } from '@/lib/utils/templates/__tests__/fixtures/heroes-pack';

const unit = (slug: string) => HEROES.bySlug('units', slug);

const abilityNames = (slug: string) =>
    packAbilities('units', slug)
        .map((a) => a.name)
        .filter((name) => name !== 'Літає');

describe('огляд юнітів 2026-10-19 — дані', () => {
    it('заклинання', () => {
        expect(unit('dark-elves-shadow-witch').knownSpells).toEqual([
            'weakness',
            'slow',
            'frailty',
            'plague',
        ]);
        expect(unit('dark-elves-shadow-matriarch').knownSpells).toEqual([
            'weakness',
            'slow',
            'frailty',
            'plague',
            'confusion',
            'suffering',
            'sorrow',
        ]);
        expect(unit('mages-mage').knownSpells).toEqual([
            'eldritch-arrow',
            'stone-spikes',
            'ice-bolt',
            'lightning-bolt',
            'summon-air-elemental',
        ]);
        expect(unit('mages-archmage').knownSpells).toEqual([
            'fireball',
            'fire-wall',
            'circle-of-winter',
            'chain-lightning',
            'meteor-shower',
            'cleansing',
        ]);
        expect(unit('demons-cave-demon').knownSpells).toEqual([
            'fireball',
            'frailty',
        ]);
        expect(unit('demons-cave-lord').knownSpells).toEqual([
            'fireball',
            'frailty',
            'meteor-shower',
        ]);
        expect(unit('elves-druid').knownSpells).toEqual([
            'lightning-bolt',
            'stone-spikes',
        ]);
        expect(unit('elves-elder-druid').knownSpells).toEqual([
            'lightning-bolt',
            'stone-spikes',
            'stoneskin',
        ]);
        expect(unit('dwarves-flame-priest').knownSpells).toEqual([
            'ice-bolt',
            'lightning-bolt',
            'fireball',
            'fire-wall',
        ]);
        expect(unit('dwarves-arkat-priest').knownSpells).toContain('evasion');
    });

    it('здібності', () => {
        expect(abilityNames('elves-forest-ranger')).toEqual([
            'Приголомшливий постріл',
        ]);
        for (const key of [
            'dark-elves-blood-maiden',
            'dark-elves-blood-fury',
            'dark-elves-blood-sister',
        ])
            expect(abilityNames(key)).toContain('Удар і повернення');
        expect(abilityNames('elves-wind-dancer')).toEqual(['Танець вітру']);
        expect(abilityNames('elves-light-unicorn')).toEqual([
            'Аура опору магії',
            'Світле відлуння',
        ]);
        expect(abilityNames('elves-wild-ent')).toContain('Сплутування');
        expect(abilityNames('mages-archmage')).toContain('Енергетичний канал');
        for (const key of [
            'necromancers-skeleton',
            'necromancers-skeleton-archer',
            'necromancers-skeleton-warrior',
        ])
            expect(abilityNames(key)).not.toContain('Кістяне тіло');
        expect(abilityNames('necromancers-skeleton-warrior')).toContain(
            'Великий щит'
        );
        expect(abilityNames('humans-defender-of-faith')).toEqual([
            'Подвійна відсіч',
        ]);
        expect(abilityNames('mages-rakshasa-kshatriya')).toContain('Натиск');
        expect(abilityNames('mages-elemental-gargoyle')).toEqual([
            'Механізм',
            'Аура стихій',
        ]);
        expect(abilityNames('mages-magnetic-golem')).toContain('Магнітне поле');
        for (const key of [
            'mages-elemental-gargoyle',
            'mages-magnetic-golem',
            'mages-rakshasa-kshatriya',
        ])
            for (const a of packAbilities('units', key))
                expect(AbilitySchema.safeParse(a).success).toBe(true);
        expect(abilityNames('dark-elves-shadow-mistress')).toEqual([
            'Тіньове прокляття',
        ]);
        expect(unit('dark-elves-shadow-mistress').knownSpells).toEqual([
            'suffering',
        ]);
    });

    it('грифони й вогняний демон', () => {
        expect(abilityNames('humans-royal-griffin')).toEqual([
            'Безмежна відсіч',
            'Пікірування',
        ]);
        expect(abilityNames('humans-battle-griffin')).toEqual([
            'Безмежна відсіч',
            'Шквал',
        ]);
        expect(unit('humans-battle-griffin').attacks).toEqual([
            {
                name: 'Пазурі',
                type: 'melee',
                damageDice: '2d8+4',
                damageType: 'slashing',
                attackBonus: 0,
            },
        ]);
        expect(abilityNames('demons-fire-demon')).toContain('Вогняний вибух');

        for (const key of [
            'humans-royal-griffin',
            'humans-battle-griffin',
            'demons-fire-demon',
        ])
            for (const a of packAbilities('units', key))
                expect(AbilitySchema.safeParse(a).success).toBe(true);
    });

    it('наскрізний постріл і вогняна хвиля', () => {
        expect(abilityNames('mages-battle-mage')).toEqual([
            'Аура пригнічення магії',
            'Наскрізний постріл',
        ]);
        expect(abilityNames('dwarves-jarl')).toEqual([
            'Вогонь',
            'Імунітет до вогню',
            'Вогняна хвиля',
        ]);

        for (const key of ['mages-battle-mage', 'dwarves-jarl'])
            for (const a of packAbilities('units', key))
                expect(AbilitySchema.safeParse(a).success).toBe(true);
    });
});
