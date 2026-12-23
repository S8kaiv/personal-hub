<?php

namespace App\Http\Controllers;

use App\Services\Gamification\GamificationService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(Request $request, GamificationService $gamification): Response
    {
        $user = $request->user();

        return Inertia::render('dashboard', [
            'gamification' => $gamification->progress($user),
            'subjectsCount' => $user->subjects()->count(),
            'recentXpLogs' => $user->xpLogs()
                ->latest('created_at')
                ->limit(8)
                ->get(['id', 'source_type', 'xp_amount', 'description', 'created_at']),
        ]);
    }
}
