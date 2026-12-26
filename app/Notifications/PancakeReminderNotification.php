<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class PancakeReminderNotification extends Notification
{
    use Queueable;

    /**
     * @param  list<string>  $digestLines
     */
    public function __construct(
        public readonly string $kind,
        public readonly string $title,
        public readonly string $body,
        public readonly string $url,
        public readonly string $dedupeKey,
        public readonly array $digestLines = [],
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        // shortcut: Expo Push channel plugs in here once the mobile app registers device tokens.
        if ($this->kind === 'digest') {
            return ['mail'];
        }

        return ['database'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $mail = (new MailMessage)
            ->subject($this->title)
            ->greeting("Hi {$notifiable->name},")
            ->line($this->body);

        foreach ($this->digestLines as $line) {
            $mail->line("• {$line}");
        }

        return $mail
            ->action('Open Pancake', url($this->url))
            ->line('You can turn off daily reminder emails anytime in Profile settings.');
    }

    /**
     * Consistent web + future Expo push payload contract.
     *
     * @return array{kind: string, title: string, body: string, url: string, dedupe_key: string}
     */
    public function toArray(object $notifiable): array
    {
        return [
            'kind' => $this->kind,
            'title' => $this->title,
            'body' => $this->body,
            'url' => $this->url,
            'dedupe_key' => $this->dedupeKey,
        ];
    }
}
