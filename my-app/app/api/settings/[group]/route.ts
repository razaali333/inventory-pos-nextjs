// app/api/settings/[group]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getGroup, setGroup } from '@/server/settings.service';

type GroupRouteContext = {
  params: Promise<{ group: string }>;
};

export async function GET(_: NextRequest, { params }: GroupRouteContext) {
  const { group } = await params;
  const data = await getGroup(group);
  return NextResponse.json({ group, data });
}

export async function PUT(req: NextRequest, { params }: GroupRouteContext) {
  const { group } = await params;
  const body = await req.json();           // expects { key1: "value", key2: 123, ... }
  await setGroup(group, body);
  return NextResponse.json({ ok: true });
}
