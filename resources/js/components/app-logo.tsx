export default function AppLogo() {
    return (
        <>
            <div
                className="relative flex aspect-square size-8 shrink-0 items-center justify-center rounded-[10px]"
                style={{ backgroundColor: 'var(--md-primary)' }}
                aria-hidden="true"
            >
                <span
                    className="absolute top-[7px] left-[7px] size-[8px] rounded-[2.5px]"
                    style={{ backgroundColor: 'var(--md-primary-fixed-dim)' }}
                />
                <span
                    className="absolute right-[7px] bottom-[7px] size-[8px] rounded-[2.5px] opacity-90"
                    style={{ backgroundColor: 'var(--md-on-primary)' }}
                />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm group-data-[collapsible=icon]:hidden">
                <span className="truncate leading-none font-bold tracking-[-0.02em]">Personal Hub</span>
            </div>
        </>
    );
}
