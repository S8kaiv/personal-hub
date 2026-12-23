import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type SharedData, type Subject } from '@/types';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard'},
    { title: 'Subjects', href: '/subjects'},
];

const COLOR_PRESETS = ['#6366f1', '#0ea5e9', '#10b981', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];

export default function SubjectsIndex({ subjects }: { subjects: Subject[] })
{
    const { flash } = usePage<SharedData>().props;
    const [editingId, setEditingId] = useState<number | null>(null);

    const createForm = useForm({
        name: '',
        color: COLOR_PRESETS[0],
    });

    const editForm = useForm({
        name: '',
        color: COLOR_PRESETS[0],
    });

    const handleCreate: FormEventHandler = (e) => {
        e.preventDefault();
        createForm.post(route('subjects.store'), {
            preserveScroll: true,
            onSuccess: () => createForm.reset('name'),
        });
    };

    const startEditing = (subject: Subject) => {
        setEditingId(subject.id);
        editForm.setData({ name: subject.name, color: subject.color });
        editForm.clearErrors();
    };

    const handleUpdate: FormEventHandler = (e) => {
        e.preventDefault();
        if (editingId === null) return;

        editForm.patch(route('subjects.update', editingId), {
            preserveScroll: true,
            onSuccess: () => setEditingId(null),
        });
    };

    const handleDelete = (subject: Subject) => {
        if (!window.confirm(`Delete "${subject.name}"? Linked items will be kept without a subject.`)) {
            return;
        }
        router.delete(route('subjects.destroy', subject.id), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Subjects" />
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                {flash.success && (
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
                        {flash.success}
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <Card className="lg:col-span-1">
                        <CardHeader>
                            <CardTitle>Add Subject</CardTitle>
                            <CardDescription>Group assignments, tasks, notes, and study sessions.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form onSubmit={handleCreate} className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="subject-name">Name</Label>
                                    <Input id="subject-name" value={createForm.data.name} onChange={(e) => createForm.setData('name', e.target.value)} placeholder="e.g, Data Structures" required />
                                    <InputError message={createForm.errors.name} />
                                </div>

                                <div className="space-y-2">
                                    <Label>Color</Label>
                                    <div className="flex flex-wrap gap-2">
                                        {COLOR_PRESETS.map((hex) => (
                                            <button key={hex} type="button" onClick={() => createForm.setData('color', hex)} className={`size-7 rounded-full border-2 transition-transform ${
                                                createForm.data.color === hex ? 'scale-110 border-foreground' : 'border-transparent opacity-80 hover:opacity-100'
                                                }`}
                                                style={{ backgroundColor: hex }}
                                                aria-label={`Select color ${hex}`}
                                            />
                                        ))}
                                    </div>
                                    <InputError message={createForm.errors.color} />
                                </div>

                                <Button type="submit" disabled={createForm.processing} className="w-full">
                                    <Plus className="mr-2 size-4" />
                                    Create Subject
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <Card className="lg:col-span-2">
                        <CardHeader>
                            <CardTitle>Your Subjects ({subjects.length})</CardTitle>
                            <CardDescription>Color-coded categories shared across your workspace.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {subjects.length === 0 ? (
                                <p className="text-muted-foreground py-8 text-center text-sm">
                                    No subjects yet. Create your first subject on the left to organize your work.
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {subjects.map((subject) => (
                                        <li key={subject.id} className="py-3 first:pt-0 last:pb-0">
                                            {editingId === subject.id ? (
                                                <form onSubmit={handleUpdate} className="flex flex-col gap-3 sm:flex-row sm:items-center">
                                                    <div className="flex-1 space-y-1">
                                                        <Input value={editForm.data.name} onChange={(e) => editForm.setData('name', e.target.value)} required />
                                                        <InputError message={editForm.errors.name} />
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        {COLOR_PRESETS.map((hex) => (
                                                            <button
                                                                key={hex}
                                                                type="button"
                                                                onClick={() => editForm.setData('color', hex)}
                                                                className={`size-5 rounded-full border ${editForm.data.color === hex ? 'border-foreground scale-110' : 'border-transparent'}`}
                                                                style={{ backgroundColor: hex }}
                                                                aria-label={`Edit color ${hex}`}
                                                            />
                                                        ))}
                                                    </div>
                                                    <div className="flex items-center gap-1">
                                                        <Button type="submit" size="sm" disabled={editForm.processing}>
                                                            <Check className="size-4" />
                                                        </Button>
                                                        <Button type="button" size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                                                            <X className="size-4" />
                                                        </Button>
                                                    </div>
                                                </form>
                                                ) : (
                                                <div className="flex items-center justify-between gap-3">
                                                    <div className="flex items-center gap-3">
                                                        <span className="size-3.5 shrink-0 rounded-full" style={{ backgroundColor: subject.color }} />
                                                        <span className="font-medium">{subject.name}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1">
                                                        <Button type="button" size="sm" variant="ghost" onClick={() => startEditing(subject)}>
                                                            <Pencil className="size-4" />
                                                        </Button>
                                                        <Button type="button" size="sm" variant="ghost" onClick={() => handleDelete(subject)}>
                                                            <Trash2 className="text-destructive size-4" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
