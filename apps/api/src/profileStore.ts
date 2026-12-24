import type { PrismaClient } from "./generated/prisma/client.js";
import { ProfileSchema, type Profile } from "@resume-lab/shared";
import { asJson, toJson } from "./db.js";

type ProfileRow = {
  data: unknown;
  phone: string | null;
  location: string | null;
  linkedinUrl: string | null;
  portfolioUrl: string | null;
  headline: string | null;
};

function overlayContactFields(profile: Profile, row: ProfileRow): Profile {
  return {
    ...profile,
    identity: {
      ...profile.identity,
      phone: profile.identity.phone || row.phone || "",
      location: profile.identity.location || row.location || "",
      linkedIn: profile.identity.linkedIn || row.linkedinUrl || "",
      portfolio: profile.identity.portfolio || row.portfolioUrl || "",
      headline: profile.identity.headline || row.headline || "",
    },
  };
}

function contactColumns(profile: Profile) {
  const { identity } = profile;
  return {
    phone: identity.phone?.trim() || null,
    location: identity.location?.trim() || null,
    linkedinUrl: identity.linkedIn?.trim() || null,
    portfolioUrl: identity.portfolio?.trim() || null,
    headline: identity.headline?.trim() || null,
  };
}

export async function getProfile(
  prisma: PrismaClient,
  userId: string,
): Promise<Profile> {
  const row = await prisma.profile.findUnique({
    where: { userId },
    select: {
      data: true,
      phone: true,
      location: true,
      linkedinUrl: true,
      portfolioUrl: true,
      headline: true,
    },
  });
  if (!row) return ProfileSchema.parse({});
  const parsed = ProfileSchema.parse(asJson(row.data));
  return overlayContactFields(parsed, row);
}

export async function saveProfile(
  prisma: PrismaClient,
  userId: string,
  profile: Profile,
) {
  const columns = contactColumns(profile);
  await prisma.profile.upsert({
    where: { userId },
    create: { userId, data: toJson(profile), ...columns },
    update: { data: toJson(profile), ...columns },
  });
}
