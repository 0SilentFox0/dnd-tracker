import { createCampaignCrudApi } from '@/lib/api/systems-kit';
import type { ClassFormData } from '@/systems/d20/rules/classes/types';
import type { GameClassData } from '@/systems/d20/types/classes';

const classesApi = createCampaignCrudApi<
    GameClassData,
    ClassFormData,
    Partial<ClassFormData>,
    { ok: true }
>('/classes');

export const getClasses = classesApi.list;
export const getClass = classesApi.get;
export const createClass = classesApi.create;
export const updateClass = classesApi.update;
export const deleteClass = classesApi.remove;
