import type { CharacteristicReader } from '@/systems/wfrp/rules/public';
import { careerInput, type CareerState, readCareer } from './state';

declare module '@/systems/wfrp/rules/characteristics/parts' {
    interface CharacteristicParts {
        career?: CareerState;
    }
}

export const CAREER_READER: CharacteristicReader = {
    key: 'career',
    read: readCareer,
    input: careerInput,
    access: 'open',
};
