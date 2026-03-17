<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SiteUser extends Model
{
    /** Table & PK (not Laravel defaults) */
    protected $table = 'siteusers';     // change if your table name differs
    protected $primaryKey = 'su_id';
    public $timestamps = false;          // your table uses date_added, not created_at/updated_at

    /** Mass-assignable columns */
    protected $fillable = [
        'username',
        'password',
        'fullname',
        'firstname',
        'lastname',
        'email',
        'user_type',
        'telephone',
        'country_id',
        'newsletter',
        'ip',
        'date_added',
        'status',
        'approved',
        'howDidYouHear',
        'mobileNumber',
        'city',
        'pos_open',
        'logged_in',
        'update_pass',
        'user_right',
    ];

    /** Casts */
    protected $casts = [
        'user_type'   => 'integer',
        'country_id'  => 'integer',
        'newsletter'  => 'integer',
        'status'      => 'integer',
        'approved'    => 'integer',
        'pos_open'    => 'integer',
        'logged_in'   => 'integer',
        'update_pass' => 'integer',
        'date_added'  => 'datetime',
    ];

    /**
     * Mutator: legacy 32-char column → MD5 hash.
     * If you later migrate to bcrypt, change this to Hash::make and extend column length.
     */
    public function setPasswordAttribute($value): void
    {
        if (! $value) {
            $this->attributes['password'] = null;
            return;
        }
        // store exactly 32 chars
        $this->attributes['password'] = md5((string) $value);
    }

    /** Convenience: build fullname automatically when one part changes */
    public function setFirstnameAttribute($value): void
    {
        $this->attributes['firstname'] = $value;
        $this->attributes['fullname'] = trim(($value ?? '') . ' ' . ($this->lastname ?? '')) ?: null;
    }

    public function setLastnameAttribute($value): void
    {
        $this->attributes['lastname'] = $value;
        $this->attributes['fullname'] = trim(($this->firstname ?? '') . ' ' . ($value ?? '')) ?: null;
    }
}
