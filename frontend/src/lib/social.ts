import { z } from 'zod';
import { AtSign, Globe, Link, Star, type LucideIcon } from 'lucide-react';

// Website + social links captured on a dealer during application and profile
// editing, rendered on the public dealer profile. "Extensible set": add a
// platform by appending here and to the backend SocialLinksDto.
export type SocialPlatformKey =
  | 'website'
  | 'trustpilot'
  | 'instagram'
  | 'facebook'
  | 'x'
  | 'youtube';

export interface SocialPlatform {
  key: SocialPlatformKey;
  label: string;
  placeholder: string;
  icon: LucideIcon;
}

export const SOCIAL_PLATFORMS: SocialPlatform[] = [
  {
    key: 'website',
    label: 'Website',
    placeholder: 'https://yourdealership.com',
    icon: Globe,
  },
  {
    key: 'trustpilot',
    label: 'Trustpilot',
    placeholder: 'https://uk.trustpilot.com/review/yourdealership.com',
    icon: Star,
  },
  {
    key: 'instagram',
    label: 'Instagram',
    placeholder: 'https://instagram.com/yourhandle',
    icon: AtSign,
  },
  {
    key: 'facebook',
    label: 'Facebook',
    placeholder: 'https://facebook.com/yourpage',
    icon: Link,
  },
  {
    key: 'x',
    label: 'X (Twitter)',
    placeholder: 'https://x.com/yourhandle',
    icon: AtSign,
  },
  {
    key: 'youtube',
    label: 'YouTube',
    placeholder: 'https://youtube.com/@yourchannel',
    icon: Link,
  },
];

export type SocialLinks = Partial<Record<SocialPlatformKey, string>>;

// Empty string for every platform — a stable starting point for form state.
export function emptySocialLinks(): Record<SocialPlatformKey, string> {
  return SOCIAL_PLATFORMS.reduce(
    (acc, p) => ({ ...acc, [p.key]: '' }),
    {} as Record<SocialPlatformKey, string>,
  );
}

// Prepend https:// when the user omitted the scheme so a bare "example.com"
// still saves as a usable link.
export function normalizeUrl(value: string): string {
  const v = value.trim();
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

// A valid http(s) URL whose host has a real TLD (a dot), mirroring the backend
// `@IsUrl()` rule so bad values fail inline here instead of 400-ing on save.
function isValidSocialUrl(value: string): boolean {
  if (!z.url().safeParse(value).success) return false;
  try {
    const { protocol, hostname } = new URL(value);
    if (protocol !== 'http:' && protocol !== 'https:') return false;
    if (hostname.includes('_')) return false;
    return /\.[a-z]{2,}$/i.test(hostname);
  } catch {
    return false;
  }
}

// One optional URL field: blank passes; anything else must be a valid URL after
// scheme normalization.
const socialUrlField = z
  .string()
  .trim()
  .transform((v) => (v ? normalizeUrl(v) : ''))
  .refine((v) => v === '' || isValidSocialUrl(v), {
    message: 'Enter a valid URL',
  });

export const socialLinksSchema = z.object({
  website: socialUrlField,
  trustpilot: socialUrlField,
  instagram: socialUrlField,
  facebook: socialUrlField,
  x: socialUrlField,
  youtube: socialUrlField,
});

// Validate a raw {key: input} map. On success returns only the non-empty,
// normalized links (ready to persist); on failure returns per-field messages.
export function parseSocialLinks(
  raw: Record<SocialPlatformKey, string>,
):
  | { success: true; data: SocialLinks }
  | { success: false; errors: Partial<Record<SocialPlatformKey, string>> } {
  const result = socialLinksSchema.safeParse(raw);
  if (!result.success) {
    const errors: Partial<Record<SocialPlatformKey, string>> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0] as SocialPlatformKey;
      if (key && !errors[key]) errors[key] = issue.message;
    }
    return { success: false, errors };
  }
  const data: SocialLinks = {};
  for (const p of SOCIAL_PLATFORMS) {
    const value = result.data[p.key];
    if (value) data[p.key] = value;
  }
  return { success: true, data };
}
