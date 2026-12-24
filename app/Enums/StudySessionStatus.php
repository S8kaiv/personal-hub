<?php

namespace App\Enums;

enum StudySessionStatus: string
{
    case Planned = 'planned';
    case Completed = 'completed';
    case Skipped = 'skipped';
}
