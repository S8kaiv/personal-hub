import { HoldConfirmButton } from '@/components/gsap-motion';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useForm } from '@inertiajs/react';
import { type FormEventHandler, useRef } from 'react';

export default function DeleteUser() {
    const passwordInput = useRef<HTMLInputElement>(null);
    const { data, setData, delete: destroy, processing, reset, errors, clearErrors } = useForm({ password: '' });

    const submitDelete = () => {
        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => passwordInput.current?.focus(),
            onFinish: () => reset(),
        });
    };

    const handleFormSubmit: FormEventHandler = (e) => {
        e.preventDefault();
    };

    const closeModal = () => {
        clearErrors();
        reset();
    };

    return (
        <Card>
            <CardHeader className="pb-3">
                <p className="eyebrow-mono text-muted-foreground">Danger zone</p>
                <CardTitle className="mt-0.5 text-[15px] font-semibold tracking-[-0.015em]">Delete account</CardTitle>
            </CardHeader>
            <CardContent>
                <div
                    className="space-y-4 rounded-2xl p-4"
                    style={{
                        backgroundColor: 'var(--md-error-container)',
                        color: 'var(--md-on-error-container)',
                    }}
                >
                    <div className="space-y-1">
                        <p className="text-sm font-semibold">Permanently remove your account</p>
                        <p className="text-xs leading-relaxed opacity-85">
                            Deleting your account removes all tasks, subjects, notes, study sessions, and finance records. This cannot be undone.
                        </p>
                    </div>

                    <Dialog>
                        <DialogTrigger asChild>
                            <Button variant="destructive" size="sm" className="rounded-full px-4">
                                Delete account
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogTitle>Are you sure you want to delete your account?</DialogTitle>
                            <DialogDescription>
                                Once your account is deleted, all of its resources and data will also be permanently deleted. Please enter your
                                password to confirm.
                            </DialogDescription>
                            <form className="space-y-5" onSubmit={handleFormSubmit}>
                                <div className="grid gap-2">
                                    <Label htmlFor="password" className="sr-only">
                                        Password
                                    </Label>

                                    <Input
                                        id="password"
                                        type="password"
                                        name="password"
                                        ref={passwordInput}
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        placeholder="Password"
                                        autoComplete="current-password"
                                    />

                                    <InputError message={errors.password} />
                                </div>

                                <DialogFooter>
                                    <DialogClose asChild>
                                        <Button type="button" variant="secondary" onClick={closeModal}>
                                            Cancel
                                        </Button>
                                    </DialogClose>

                                    <HoldConfirmButton onConfirm={submitDelete} disabled={processing} holdingLabel="Keep holding…">
                                        Hold to delete account
                                    </HoldConfirmButton>
                                </DialogFooter>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>
            </CardContent>
        </Card>
    );
}
