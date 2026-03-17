<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    /**
     * POST /api/login
     * Body: { email, password }
     * Returns: { ok, token, user }
     */
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email'    => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $data['email'])->first();
        // return response()->json(['ok' => true, 'user' => $user], 200);

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            return response()->json([
                'ok'      => false,
                'message' => 'Invalid credentials.',
            ], 401);
        }

        // Issue a new plaintext token (we'll return this to the client)
        $plainToken = Str::random(60);

        // Store only a hash of the token in DB (safer than plaintext)
        $user->forceFill([
            'api_token'            => hash('sha256', $plainToken),
            'api_token_expires_at' => Carbon::now()->addDays(7), // 7-day expiry
        ])->save();

        return response()->json([
            'ok'    => true,
            'token' => $plainToken,
            'user'  => [
                'id'    => $user->user_id,
                'name'  => $user->username,
                'email' => $user->email,
            ],
        ]);
    }

    /**
     * GET /api/me   (protected with auth.token)
     * Reads user from request (set by TokenAuth middleware)
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            // Fallback to header parsing if middleware not applied
            $user = $this->userFromAuthorizationHeader($request);
        }

        if (! $user) {
            return response()->json(['ok' => false, 'message' => 'Unauthorized'], 401);
        }

        return response()->json([
            'ok'   => true,
            'user' => [
                'id'    => $user->id,
                'name'  => $user->name,
                'email' => $user->email,
            ],
        ]);
    }

    /**
     * POST /api/logout   (protected with auth.token)
     * Invalidates the current token.
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user() ?: $this->userFromAuthorizationHeader($request);

        if ($user) {
            $user->forceFill([
                'api_token'            => null,
                'api_token_expires_at' => null,
            ])->save();
        }

        return response()->json(['ok' => true]);
    }

    /* ----------------- Helpers ----------------- */

    /**
     * Fallback helper to read/verify Bearer token without middleware.
     */
    private function userFromAuthorizationHeader(Request $request): ?User
    {
        $auth = $request->header('Authorization');
        if (! $auth || ! str_starts_with($auth, 'Bearer ')) {
            return null;
        }

        $plain = substr($auth, 7);
        $hash  = hash('sha256', $plain);

        return User::where('api_token', $hash)
            ->where(function ($q) {
                $q->whereNull('api_token_expires_at')
                  ->orWhere('api_token_expires_at', '>', Carbon::now());
            })
            ->first();
    }
}
