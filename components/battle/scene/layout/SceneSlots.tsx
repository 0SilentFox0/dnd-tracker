'use client';

import { createContext, useContext } from 'react';

import {
    EMPTY_SCENE_SLOTS,
    type SceneSlotName,
    type SceneSlots,
} from '@/types/battle-scene';

export type { SceneSlotName, SceneSlots };

export const SceneSlotsContext = createContext<SceneSlots>(EMPTY_SCENE_SLOTS);

export const useSceneSlot = (name: SceneSlotName) =>
    useContext(SceneSlotsContext)[name];
