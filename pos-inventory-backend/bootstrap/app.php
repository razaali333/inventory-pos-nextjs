<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

// Add this import if you prefer referencing the class directly below.
// use App\Http\Middleware\TokenAuth;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__ . '/../routes/web.php',
        api: __DIR__ . '/../routes/api.php',
        commands: __DIR__ . '/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        /**
         * Register middleware aliases here.
         * Now you can protect routes with ->middleware('auth.token')
         */
        $middleware->alias([
            'auth.token' => \App\Http\Middleware\TokenAuth::class,
            // other aliases...
        ]);

        // (Optional) Ensure CORS middleware is present globally
        // $middleware->append(\Illuminate\Http\Middleware\HandleCors::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })
    ->create();
