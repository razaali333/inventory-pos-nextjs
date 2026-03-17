<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CreditCardMerchant extends Model
{
    protected $table = 'credit_card_merchants';
    protected $fillable = [
        'percentage',
        'fromto',	
    ];
}
