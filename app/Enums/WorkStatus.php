<?php

namespace App\Enums;

enum WorkStatus: string
{
    case Todo = 'todo';
    case InProgress = 'in_progress';
    case Completed = 'completed';
}
