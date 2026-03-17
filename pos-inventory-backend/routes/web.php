<?php

use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Hash;
use App\Http\Controllers\SettingsController;
Route::get('/', function () {
    $password = 'password';
    dd( Hash::make($password));
    return view('welcome');
});



// Sanctum’s CSRF cookie (GET /sanctum/csrf-cookie) is auto-registered.
// Keep login/logout on the "web" middleware so session cookies are set.
