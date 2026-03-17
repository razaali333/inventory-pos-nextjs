<?php

// app/Models/Setting.php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $table = 'setting';
    protected $primaryKey = 'setting_id';
    public $timestamps = false;

    protected $fillable = ['group', 'key', 'value'];

    // helpers
    public static function getGroup(string $group): array {
        return self::where('group', $group)->get()->pluck('value', 'key')->toArray();
    }

    public static function setGroup(string $group, array $data): void {
        \DB::transaction(function () use ($group, $data) {
            foreach ($data as $k => $v) {
                self::updateOrCreate(
                    ['group' => $group, 'key' => $k],
                    ['value' => is_null($v) ? '' : (string)$v]
                );
            }
        });
    }
}
