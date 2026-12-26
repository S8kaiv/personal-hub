<?php

namespace Tests\Feature;

use App\Models\FinanceAccount;
use App\Models\Note;
use App\Models\Subject;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class TrustAndSafetyTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_honeypot_blocks_bot_submissions_without_creating_a_user(): void
    {
        $response = $this->post('/register', [
            'name' => 'Bot User',
            'email' => 'bot@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'website' => 'https://spam.example.com',
        ]);

        $response->assertStatus(422);
        $this->assertDatabaseMissing('users', ['email' => 'bot@example.com']);
        $this->assertGuest();
    }

    public function test_public_auth_endpoints_are_rate_limited(): void
    {
        Notification::fake();

        for ($i = 0; $i < 5; $i++) {
            $this->post('/forgot-password', ['email' => 'nobody@example.com']);
        }

        $this->post('/forgot-password', ['email' => 'nobody@example.com'])
            ->assertStatus(429);
    }

    public function test_guests_cannot_export_data(): void
    {
        $this->get(route('profile.export'))
            ->assertRedirect(route('login'));
    }

    public function test_user_can_export_only_their_own_data_without_sensitive_fields(): void
    {
        $user = User::factory()->create(['name' => 'Kaito', 'currency_code' => 'PHP']);
        $otherUser = User::factory()->create(['name' => 'Stranger']);

        $subject = Subject::create([
            'user_id' => $user->id,
            'name' => 'Algorithms',
            'code' => 'CS201',
            'color' => '#6366f1',
            'weekly_target_minutes' => 120,
        ]);

        Task::create([
            'user_id' => $user->id,
            'subject_id' => $subject->id,
            'title' => 'Finish problem set',
            'status' => 'todo',
            'priority' => 'medium',
        ]);

        Note::create([
            'user_id' => $user->id,
            'subject_id' => $subject->id,
            'title' => 'Graph traversal notes',
            'content' => 'BFS uses a queue.',
        ]);

        FinanceAccount::create([
            'user_id' => $user->id,
            'name' => 'Cash',
            'kind' => 'cash',
            'color' => '#10b981',
            'starting_balance_cents' => 50000,
        ]);

        Subject::create([
            'user_id' => $otherUser->id,
            'name' => 'Private Foreign Subject',
            'code' => 'SEC999',
            'color' => '#ef4444',
            'weekly_target_minutes' => 60,
        ]);

        $response = $this->actingAs($user)->get(route('profile.export'));

        $response->assertOk();
        $this->assertStringContainsString('application/json', (string) $response->headers->get('content-type'));
        $this->assertStringContainsString('pancake-export-', (string) $response->headers->get('content-disposition'));

        $data = json_decode($response->streamedContent(), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame('Kaito', $data['account']['name']);
        $this->assertArrayNotHasKey('password', $data['account']);
        $this->assertArrayNotHasKey('remember_token', $data['account']);

        $this->assertCount(1, $data['subjects']);
        $this->assertSame('Algorithms', $data['subjects'][0]['name']);
        $this->assertCount(1, $data['tasks']);
        $this->assertCount(1, $data['notes']);
        $this->assertCount(1, $data['finance_accounts']);
        $this->assertStringNotContainsString('Private Foreign Subject', $response->streamedContent());
    }
}
