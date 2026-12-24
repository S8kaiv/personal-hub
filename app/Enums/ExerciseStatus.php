<?php

namespace App\Enums;

enum ExerciseStatus: string
{
    case Pending = 'pending';
    case Attempted = 'attempted';
}
