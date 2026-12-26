import '../css/app.css';

import { PersistentAppLayout } from '@/layouts/app-layout';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import { route as routeFn } from 'ziggy-js';
import { initializeTheme } from './hooks/use-appearance';

declare global {
    const route: typeof routeFn;
}

type InertiaPageComponent = React.ComponentType & {
    layout?: (page: React.ReactNode) => React.ReactNode;
};

const appName = import.meta.env.VITE_APP_NAME || 'Pancake';

function usesAppShell(name: string): boolean {
    return name !== 'welcome' && name !== 'onboarding' && name !== 'legal' && !name.startsWith('auth/');
}

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: async (name) => {
        const mod = (await resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx'))) as {
            default: InertiaPageComponent;
        };

        if (usesAppShell(name) && !mod.default.layout) {
            mod.default.layout = (page: React.ReactNode) => <PersistentAppLayout>{page}</PersistentAppLayout>;
        }

        return mod;
    },
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(<App {...props} />);
    },
    progress: {
        color: '#B33F53',
    },
});

// This will set light / dark mode on load...
initializeTheme();
