'use client';

import { createContext } from 'react';

import type { HpRules } from './hp-words';

export const HpRulesContext = createContext<HpRules | null>(null);
