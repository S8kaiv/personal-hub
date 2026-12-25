import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    return (
        <span className="inline-flex min-w-0 items-center gap-2">
            <AppLogoIcon className="size-8 shrink-0" />
            <span className="truncate text-[1.05rem] leading-none font-extrabold tracking-[-0.045em] group-data-[collapsible=icon]:hidden">
                Pancake
            </span>
        </span>
    );
}
