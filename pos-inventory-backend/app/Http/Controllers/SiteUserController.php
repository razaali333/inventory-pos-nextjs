<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreSiteUserRequest;
use App\Http\Requests\UpdateSiteUserRequest;
use App\Models\SiteUser;
use Carbon\Carbon;
use Illuminate\Http\Request;

class SiteUserController extends Controller
{
    /** GET /api/site-users (with filters + pagination) */
    public function index(Request $request)
    {
        $q = SiteUser::query();

        if ($s = $request->string('name')->toString()) {
            $q->where('username', 'like', "%{$s}%");
        }
        if ($email = $request->string('email')->toString()) {
            $q->where('email', 'like', "%{$email}%");
        }
        if ($ut = $request->input('user_type')) {
            $q->where('user_type', (int) $ut);
        }
        if ($status = $request->input('status')) {
            // status can be "enabled"/"disabled" or 1/0
            $q->where('status', self::mapStatus($status));
        }
        if ($approved = $request->input('approved')) {
            $q->where('approved', self::mapApproved($approved));
        }
        if ($from = $request->input('from_date')) {
            $q->whereDate('date_added', '>=', self::parseDate($from));
        }
        if ($to = $request->input('to_date')) {
            $q->whereDate('date_added', '<=', self::parseDate($to));
        }

        $perPage = (int) $request->input('per_page', 20);
        return response()->json($q->orderByDesc('su_id')->paginate($perPage));
    }

    /** POST /api/site-users */
    public function store(StoreSiteUserRequest $request)
    {
        $data = $request->validated();

        // Map friendly strings to ints
        $data['user_type'] = self::mapUserType($data['user_type'] ?? 0);
        $data['status']    = self::mapStatus($data['status'] ?? 1);
        $data['approved']  = self::mapApproved($data['approved'] ?? 1);

        // IP + date
        $data['ip'] = $request->ip();
        $data['date_added'] = self::parseDate($data['date_added'] ?? null) ?? now();

        // Default password if not provided (stored as MD5 by model mutator)
        $data['password'] = $data['password'] ?? '123456';

        $user = SiteUser::create($data);

        return response()->json(['ok' => true, 'id' => $user->su_id], 201);
    }

    /** GET /api/site-users/{id} */
    public function show($id)
    {
        $user = SiteUser::findOrFail($id);
        return response()->json($user);
    }

    /** PUT/PATCH /api/site-users/{id} */
    public function update(UpdateSiteUserRequest $request, $id)
    {
        $user  = SiteUser::findOrFail($id);
        $data  = $request->validated();

        if (array_key_exists('user_type', $data)) {
            $data['user_type'] = self::mapUserType($data['user_type']);
        }
        if (array_key_exists('status', $data)) {
            $data['status'] = self::mapStatus($data['status']);
        }
        if (array_key_exists('approved', $data)) {
            $data['approved'] = self::mapApproved($data['approved']);
        }
        if (array_key_exists('date_added', $data)) {
            $data['date_added'] = self::parseDate($data['date_added']);
        }

        // If client sends an empty password, ignore; if provided, mutator will MD5 it
        if (array_key_exists('password', $data) && ! $data['password']) {
            unset($data['password']);
        }

        $user->update($data);

        return response()->json(['ok' => true]);
    }

    /** DELETE /api/site-users/{id} */
    public function destroy($id)
    {
        $user = SiteUser::findOrFail($id);
        $user->delete();

        return response()->json(['ok' => true]);
    }

    /* ---------- helpers ---------- */

    /** Map label to tinyint/bool */
    public static function mapStatus($v): int
    {
        if (is_numeric($v)) return (int) $v ? 1 : 0;
        return in_array(strtolower((string) $v), ['1', 'yes', 'true', 'enabled'], true) ? 1 : 0;
    }

    public static function mapApproved($v): int
    {
        if (is_numeric($v)) return (int) $v ? 1 : 0;
        return in_array(strtolower((string) $v), ['1', 'yes', 'true'], true) ? 1 : 0;
    }

    /** Accepts "dd/mm/yyyy", "yyyy-mm-dd", or Carbon-parsable */
    public static function parseDate($v): ?Carbon
    {
        if (! $v) return null;
        if (is_string($v) && str_contains($v, '/')) {
            [$d, $m, $y] = array_map('intval', explode('/', $v));
            return Carbon::createSafe($y, $m, $d, 0, 0, 0);
        }
        try { return Carbon::parse($v); } catch (\Throwable) { return null; }
    }

    /** If you receive label strings from the UI, map them to int codes used by DB */
    public static function mapUserType($v): int
    {
        if (is_numeric($v)) return (int) $v;
        $label = strtolower((string) $v);
        return match ($label) {
            'service provider', 'service_provider' => 1,
            'customer'                             => 2,
            'staff'                                => 3,
            default                                => 0,
        };
    }
}
