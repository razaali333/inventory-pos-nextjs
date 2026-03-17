// src/server/settings.service.ts
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

/** Return all settings in a group as a { key: value } map */
export async function getGroup(group: string) {
  const rows = await prisma.setting.findMany({ where: { group } });
  const obj: Record<string, string> = {};
  rows.forEach(r => { obj[r.key] = r.value; });
  return obj;
}

/** Upsert many settings inside one group atomically */
export async function setGroup(group: string, data: Record<string, string | number | boolean | null>) {
  const entries = Object.entries(data).map<[string, string]>(([k, v]) => [k, v === null ? "" : String(v)]);
  return await prisma.$transaction(
    entries.map(([k, v]) =>
      prisma.setting.upsert({
        where: { group_key: { group, key: k } }, // virtual unique below
        update: { value: v },
        create: { group, key: k, value: v }
      })
    )
  );
}
