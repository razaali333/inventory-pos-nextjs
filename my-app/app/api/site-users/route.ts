// app/api/site-users/route.ts
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { createHash } from "crypto";

function md5(s: string) {
  return createHash("md5").update(s).digest("hex");
}

// map UI label -> DB int (tweak as your app requires)
function userTypeToInt(label: string): number {
  switch (label) {
    case "Service provider":
      return 1;
    case "Customer":
      return 2;
    case "Staff":
      return 3;
    default:
      return 0;
  }
}

function parseDDMMYYYY(input?: string): Date | null {
  if (!input) return null;
  // supports "dd/mm/yyyy" or "yyyy-mm-dd"
  if (input.includes("/")) {
    const [d, m, y] = input.split("/").map((x) => parseInt(x, 10));
    if (!d || !m || !y) return null;
    return new Date(y, m - 1, d);
  }
  const maybe = new Date(input);
  return isNaN(maybe.getTime()) ? null : maybe;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // values coming from your component
    const {
      siteUserName,
      email,
      userType,
      status,
      approved,
      referal,
      dateAdded,
      firstname,
      lastname,
      telephone,
      city,
      mobileNumber,
      // optional: plain password from UI; fallback to "123456"
      password,
    } = body ?? {};

    if (!siteUserName || !email) {
      return NextResponse.json({ ok: false, error: "username and email required" }, { status: 400 });
    }

    const statusInt = status === "enabled" ? 1 : 0;
    const approvedInt = approved === "yes" ? 1 : 0;
    const date_added = parseDDMMYYYY(dateAdded) ?? new Date();

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;

    // legacy 32-char column => MD5 hash (change if you migrate)
    const hashedPassword = md5(String(password ?? "123456"));

    const record = await prisma.siteusers.create({
      data: {
        username: siteUserName,
        email,
        password: hashedPassword,
        user_type: userTypeToInt(userType),
        status: statusInt,
        approved: approvedInt,
        howDidYouHear: referal || undefined,
        date_added,
        ip: ip || undefined,
        firstname: firstname || undefined,
        lastname: lastname || undefined,
        fullname:
          firstname || lastname ? `${firstname ?? ""} ${lastname ?? ""}`.trim() : undefined,
        telephone: telephone || undefined,
        city: city || undefined,
        mobileNumber: mobileNumber || undefined,
        country_id: 0,
        newsletter: 0,
        pos_open: false,
        logged_in: false,
        update_pass: 0,
        user_right: "",
      },
      select: { su_id: true },
    });

    return NextResponse.json({ ok: true, id: record.su_id });
  } catch (err: unknown) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
