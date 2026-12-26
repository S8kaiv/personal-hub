/* prettier-ignore */
import { PersistentAppLayout } from '@/layouts/app-layout';
import {
createInertiaApp
} from '@inertiajs/react';
import createServer from '@inertiajs/react/server';
import ReactDOMServer from 'react-dom/server';

function usesAppShell(name) {
    return name !== 'welcome' && name !== 'onboarding' && name !== 'legal' && !name.startsWith('auth/');
}

createServer((page) =>
    createInertiaApp({
        page,
        render: ReactDOMServer.renderToString,
        resolve: (name) => {
            const pages = import.meta.glob('./pages/**/*.tsx', {
                eager: true,
            });
            const mod = pages[`./pages/${name}.tsx`];
            if (mod?.default && usesAppShell(name) && !mod.default.layout) {
                mod.default.layout = (pageNode) => <PersistentAppLayout>{pageNode}</PersistentAppLayout>;
            }
            return mod;
        },
        // prettier-ignore
        setup: ({ App, props }) => <App {...props} />,
    }),
);
