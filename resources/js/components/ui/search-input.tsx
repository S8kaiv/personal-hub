import { cn } from '@/lib/utils';
import { Search, X } from 'lucide-react';
import * as React from 'react';

interface SearchInputProps extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange'> {
    value: string;
    onValueChange: (value: string) => void;
    containerClassName?: string;
}

export function SearchInput({ value, onValueChange, className, containerClassName, placeholder = 'Search…', ...props }: SearchInputProps) {
    return (
        <div
            className={cn(
                'surface-tile relative flex h-10 w-full items-center rounded-full border border-input transition-[border-color,box-shadow,background-color] duration-150 ease-[var(--ease-out)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25',
                containerClassName,
            )}
        >
            <Search className="text-muted-foreground pointer-events-none ml-3.5 size-4 shrink-0" aria-hidden="true" />
            <input
                type="search"
                value={value}
                onChange={(e) => onValueChange(e.target.value)}
                placeholder={placeholder}
                className={cn(
                    'h-full w-full min-w-0 bg-transparent pr-3 pl-2.5 text-base placeholder:text-muted-foreground/80 focus:outline-hidden md:text-sm [&::-webkit-search-cancel-button]:hidden',
                    value && 'pr-9',
                    className,
                )}
                {...props}
            />
            {value && (
                <button
                    type="button"
                    onClick={() => onValueChange('')}
                    aria-label="Clear search"
                    className="pressable text-muted-foreground hover:text-foreground absolute right-2 flex size-6 items-center justify-center rounded-full hover:bg-muted"
                >
                    <X className="size-3.5" />
                </button>
            )}
        </div>
    );
}
