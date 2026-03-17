<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Mass assignable attributes.
     *
     * @var list<string>
     */
    protected $table = 'user';     // change if your table name differs
    protected $primaryKey = 'user_id';
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /**
     * Hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Casts.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            // Laravel 11+ hashed casting
            'password' => 'hashed',
        ];
    }

    /**
     * One-to-many: user -> api_tokens
     */
    public function tokens(): HasMany
    {
        return $this->hasMany(ApiToken::class);
    }

    /**
     * Issue a new plaintext API token and store its SHA-256 hash.
     *
     * @param  string|null  $name       Optional token label (e.g. "web", "mobile")
     * @param  Carbon|null  $expiresAt  Optional expiry
     * @return string  The plaintext token to return to the client
     */
    public function issueToken(?string $name = 'login', ?Carbon $expiresAt = null): string
    {
        // 64 hex chars (256-bit) — good entropy and URL-safe
        $plain = bin2hex(random_bytes(32));

        $this->tokens()->create([
            'name'       => $name ?? 'login',
            'token'      => hash('sha256', $plain),
            'expires_at' => $expiresAt,
        ]);

        return $plain;
    }

    /**
     * Revoke a specific token by its plaintext value.
     */
    public function revokeToken(string $plain): void
    {
        $hash = hash('sha256', $plain);
        $this->tokens()->where('token', $hash)->delete();
    }

    /**
     * Revoke all tokens for this user.
     */
    public function revokeAllTokens(): void
    {
        $this->tokens()->delete();
    }
}
