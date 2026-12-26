import type { ReactElement, ReactNode } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import {
    render as rtlRender,
    type RenderOptions,
} from '@testing-library/react';

import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import common from '@/messages/uk/common.json';
import dashboard from '@/messages/uk/dashboard.json';
import onboarding from '@/messages/uk/onboarding.json';
import scenario from '@/messages/uk/scenario.json';
import scenarioDesk from '@/messages/uk/scenarioDesk.json';
import show from '@/messages/uk/show.json';
import terrain from '@/messages/uk/terrain.json';
import validation from '@/messages/uk/validation.json';
import world from '@/messages/uk/world.json';
import worldEditor from '@/messages/uk/worldEditor.json';
import worldInterface from '@/messages/uk/worldInterface.json';

const messages = {
    common,
    dashboard,
    onboarding,
    scenario,
    scenarioDesk,
    show,
    terrain,
    validation,
    world,
    worldEditor,
    worldInterface,
};

export const IntlWrapper = ({ children }: { children: ReactNode }) => (
    <NextIntlClientProvider
        locale="uk"
        messages={messages}
        timeZone="Europe/Kyiv"
    >
        {children}
    </NextIntlClientProvider>
);

export const render = (
    ui: ReactElement,
    options?: Omit<RenderOptions, 'wrapper'>
) => rtlRender(ui, { wrapper: IntlWrapper, ...options });

export const renderWithConfirm = (ui: ReactElement) =>
    render(<ConfirmProvider>{ui}</ConfirmProvider>);
