import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { type JSONContent } from '@tiptap/core';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, BookOpenText, Heading2, Italic, List, ListOrdered, Redo2, Undo2 } from 'lucide-react';
import { useEffect, useRef } from 'react';

function parseInlineText(text: string): JSONContent[] {
    if (text === '') {
        return [];
    }

    const nodes: JSONContent[] = [];
    const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(text)) !== null) {
        if (match.index > lastIndex) {
            nodes.push({ type: 'text', text: text.slice(lastIndex, match.index) });
        }

        const token = match[0];
        if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
            nodes.push({ type: 'text', text: token.slice(2, -2), marks: [{ type: 'bold' }] });
        } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
            nodes.push({ type: 'text', text: token.slice(1, -1), marks: [{ type: 'italic' }] });
        } else {
            nodes.push({ type: 'text', text: token });
        }

        lastIndex = pattern.lastIndex;
    }

    if (lastIndex < text.length) {
        nodes.push({ type: 'text', text: text.slice(lastIndex) });
    }

    return nodes;
}

function structuredTextToDoc(text: string): JSONContent {
    const trimmed = text.trim();
    if (trimmed === '') {
        return { type: 'doc', content: [{ type: 'paragraph' }] };
    }

    const lines = text.split(/\r?\n/);
    const content: JSONContent[] = [];
    let activeList: { type: 'bulletList' | 'orderedList'; items: JSONContent[] } | null = null;

    const flushList = () => {
        if (!activeList) return;
        content.push({ type: activeList.type, content: activeList.items });
        activeList = null;
    };

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (line === '') {
            flushList();
            continue;
        }

        const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
            flushList();
            const inline = parseInlineText(headingMatch[1].trim());
            content.push({ type: 'heading', attrs: { level: 2 }, content: inline.length > 0 ? inline : undefined });
            continue;
        }

        const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
        if (bulletMatch) {
            if (activeList && activeList.type !== 'bulletList') {
                flushList();
            }
            if (!activeList) {
                activeList = { type: 'bulletList', items: [] };
            }
            const inline = parseInlineText(bulletMatch[1].trim());
            activeList.items.push({
                type: 'listItem',
                content: [{ type: 'paragraph', content: inline.length > 0 ? inline : undefined }],
            });
            continue;
        }

        const orderedMatch = line.match(/^\d+\.\s+(.+)$/);
        if (orderedMatch) {
            if (activeList && activeList.type !== 'orderedList') {
                flushList();
            }
            if (!activeList) {
                activeList = { type: 'orderedList', items: [] };
            }
            const inline = parseInlineText(orderedMatch[1].trim());
            activeList.items.push({
                type: 'listItem',
                content: [{ type: 'paragraph', content: inline.length > 0 ? inline : undefined }],
            });
            continue;
        }

        flushList();
        const inline = parseInlineText(line);
        content.push({ type: 'paragraph', content: inline.length > 0 ? inline : undefined });
    }

    flushList();

    return {
        type: 'doc',
        content: content.length > 0 ? content : [{ type: 'paragraph' }],
    };
}

function serializeInline(nodes?: JSONContent[]): string {
    if (!nodes || nodes.length === 0) {
        return '';
    }

    return nodes
        .map((node) => {
            if (node.type === 'hardBreak') {
                return '\n';
            }
            if (node.type !== 'text' || !node.text) {
                return '';
            }

            let out = node.text;
            const marks = node.marks ?? [];
            const hasBold = marks.some((m) => m.type === 'bold');
            const hasItalic = marks.some((m) => m.type === 'italic');

            if (out.trim() !== '') {
                if (hasItalic) out = `*${out}*`;
                if (hasBold) out = `**${out}**`;
            }

            return out;
        })
        .join('');
}

function docToStructuredText(doc: JSONContent): string {
    const blocks = doc.content ?? [];
    const lines: string[] = [];

    for (const block of blocks) {
        if (block.type === 'heading') {
            const text = serializeInline(block.content).trim();
            if (text !== '') {
                if (lines.length > 0) lines.push('');
                lines.push(`# ${text}`);
            }
        } else if (block.type === 'bulletList') {
            for (const item of block.content ?? []) {
                const text = (item.content ?? [])
                    .map((child) => serializeInline(child.content).trim())
                    .filter(Boolean)
                    .join(' ');
                if (text !== '') {
                    lines.push(`- ${text}`);
                }
            }
        } else if (block.type === 'orderedList') {
            let num = 1;
            for (const item of block.content ?? []) {
                const text = (item.content ?? [])
                    .map((child) => serializeInline(child.content).trim())
                    .filter(Boolean)
                    .join(' ');
                if (text !== '') {
                    lines.push(`${num}. ${text}`);
                    num += 1;
                }
            }
        } else if (block.type === 'paragraph') {
            const text = serializeInline(block.content).trim();
            if (text !== '') {
                lines.push(text);
            }
        }
    }

    return lines.join('\n');
}

interface NoteEditorProps {
    id?: string;
    value: string;
    onChange: (nextValue: string) => void;
    placeholder?: string;
    minHeightClass?: string;
}

export function NoteEditor({
    id,
    value,
    onChange,
    placeholder = 'Start typing your notes here...',
    minHeightClass = 'min-h-[180px]',
}: NoteEditorProps) {
    const lastEmittedRef = useRef<string>(value);

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                heading: { levels: [2] },
                codeBlock: false,
                code: false,
                blockquote: false,
                horizontalRule: false,
                strike: false,
            }),
            Placeholder.configure({
                placeholder,
            }),
        ],
        content: structuredTextToDoc(value),
        editorProps: {
            attributes: {
                ...(id ? { id } : {}),
                class: cn('px-3 py-2.5 text-sm focus:outline-hidden', minHeightClass),
                'aria-label': 'Note editor',
            },
        },
        onUpdate: ({ editor: currentEditor }) => {
            const serialized = docToStructuredText(currentEditor.getJSON());
            lastEmittedRef.current = serialized;
            onChange(serialized);
        },
    });

    const toolbarState = useEditorState({
        editor,
        selector: ({ editor: currentEditor }) => {
            if (!currentEditor) {
                return {
                    isHeading: false,
                    isBulletList: false,
                    isOrderedList: false,
                    isBold: false,
                    isItalic: false,
                    canUndo: false,
                    canRedo: false,
                };
            }

            return {
                isHeading: currentEditor.isActive('heading', { level: 2 }),
                isBulletList: currentEditor.isActive('bulletList'),
                isOrderedList: currentEditor.isActive('orderedList'),
                isBold: currentEditor.isActive('bold'),
                isItalic: currentEditor.isActive('italic'),
                canUndo: currentEditor.can().undo(),
                canRedo: currentEditor.can().redo(),
            };
        },
    });

    useEffect(() => {
        if (!editor || value === lastEmittedRef.current) {
            return;
        }
        lastEmittedRef.current = value;
        editor.commands.setContent(structuredTextToDoc(value), { emitUpdate: false });
    }, [editor, value]);

    const insertTermDefinition = () => {
        if (!editor) return;
        editor
            .chain()
            .focus()
            .insertContent({
                type: 'bulletList',
                content: [
                    {
                        type: 'listItem',
                        content: [
                            {
                                type: 'paragraph',
                                content: [
                                    { type: 'text', text: 'Key Term', marks: [{ type: 'bold' }] },
                                    { type: 'text', text: ': Simple explanation in your own words' },
                                ],
                            },
                        ],
                    },
                ],
            })
            .run();
    };

    return (
        <div className="border-input bg-background overflow-hidden rounded-xl border transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out)] focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
            <div className="bg-muted/40 flex flex-wrap items-center gap-0.5 border-b p-1" role="toolbar" aria-label="Note formatting">
                <Button
                    type="button"
                    size="sm"
                    variant={toolbarState?.isHeading ? 'secondary' : 'ghost'}
                    className="h-7 px-2 text-xs"
                    onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                    aria-pressed={toolbarState?.isHeading ?? false}
                    title="Heading"
                >
                    <Heading2 className="mr-1 size-3.5" />
                    Heading
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant={toolbarState?.isBold ? 'secondary' : 'ghost'}
                    className="h-7 px-2 text-xs"
                    onClick={() => editor?.chain().focus().toggleBold().run()}
                    aria-pressed={toolbarState?.isBold ?? false}
                    title="Bold (Ctrl+B)"
                >
                    <Bold className="size-3.5" />
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant={toolbarState?.isItalic ? 'secondary' : 'ghost'}
                    className="h-7 px-2 text-xs"
                    onClick={() => editor?.chain().focus().toggleItalic().run()}
                    aria-pressed={toolbarState?.isItalic ?? false}
                    title="Italic (Ctrl+I)"
                >
                    <Italic className="size-3.5" />
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant={toolbarState?.isBulletList ? 'secondary' : 'ghost'}
                    className="h-7 px-2 text-xs"
                    onClick={() => editor?.chain().focus().toggleBulletList().run()}
                    aria-pressed={toolbarState?.isBulletList ?? false}
                    title="Bullet list"
                >
                    <List className="size-3.5" />
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant={toolbarState?.isOrderedList ? 'secondary' : 'ghost'}
                    className="h-7 px-2 text-xs"
                    onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                    aria-pressed={toolbarState?.isOrderedList ?? false}
                    title="Numbered list"
                >
                    <ListOrdered className="size-3.5" />
                </Button>

                <span className="bg-border mx-1 h-4 w-px" aria-hidden="true" />

                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={insertTermDefinition}
                    title="Insert a highlighted Key Term and explanation"
                >
                    <BookOpenText className="mr-1 size-3.5" />
                    Term : Meaning
                </Button>

                <div className="ml-auto flex items-center gap-0.5">
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-1.5"
                        disabled={!toolbarState?.canUndo}
                        onClick={() => editor?.chain().focus().undo().run()}
                        aria-label="Undo"
                        title="Undo (Ctrl+Z)"
                    >
                        <Undo2 className="size-3.5" />
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-1.5"
                        disabled={!toolbarState?.canRedo}
                        onClick={() => editor?.chain().focus().redo().run()}
                        aria-label="Redo"
                        title="Redo (Ctrl+Shift+Z)"
                    >
                        <Redo2 className="size-3.5" />
                    </Button>
                </div>
            </div>

            <EditorContent editor={editor} />
        </div>
    );
}
