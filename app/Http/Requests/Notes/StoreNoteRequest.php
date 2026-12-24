<?php

namespace App\Http\Requests\Notes;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreNoteRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'subject_id' => [
                'nullable',
                'integer',
                Rule::exists('subjects', 'id')->where('user_id', $this->user()->id),
            ],
            'title' => ['required', 'string', 'max:160'],
            'summary' => ['nullable', 'string', 'max:'.config('hub.notes.summary_max_length')],
            'content' => ['required', 'string', 'max:'.config('hub.notes.content_max_length')],
            'is_pinned' => ['sometimes', 'boolean'],
        ];
    }
}
