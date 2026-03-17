<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
class AccountJournal extends Model
{
    protected $table = 'account_journal'; // Explicitly define table name
    protected $primaryKey = 'journal_id'; // Define custom primary key
    public $incrementing = true; // Auto-increment is enabled
    protected $keyType = 'int'; // Primary key type

    protected $fillable = [
        'ref_id',
        'user_id',
        'inv_id',
        'acc_id',
        'item_id',
        'item_type',
        'journal_details',
        'currency_rate',
        'journal_amount',
        'currency_id',
        'entry_date',
        'type',
        'show_entry',
        'time',
    ];

    protected $casts = [
        'show_entry' => 'boolean',
        'currency_rate' => 'float',
        'journal_amount' => 'float',
        'entry_date' => 'datetime',
        'time' => 'datetime:h:i:s', // Cast to time format
        'inv_id' => 'integer',
        'acc_id' => 'integer',
        'item_id' => 'integer',
        'currency_id' => 'integer',
    ];

    /**
     * Get the user who made this journal entry.
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'id');
    }

    /**
     * Get the account associated with this journal entry.
     */
    public function account(): BelongsTo
    {
        return $this->belongsTo(AccountChart::class, 'acc_id', 'cc_id');
    }

    /**
     * Get the currency associated with this journal entry.
     */
    public function currency(): BelongsTo
    {
        return $this->belongsTo(Currency::class, 'currency_id', 'id');
    }

    /**
     * Get the related item (e.g., customer) for this journal entry.
     */
   public function item(): MorphTo
    {
        return $this->morphTo();
    }
}