import type { StaticImageData } from 'next/image';

export interface GuidePhoto {
  src: StaticImageData | string;
  alt: string;
  position?: string;
  credit?: { author: string; source: string; license: string; licenseUrl: string };
}

// Only approved editorial fields cross the server/client boundary. Never pass
// a workforce record or use staff account status as publication permission.
export interface PublicGuideProfile {
  fullName: string;
  role: string;
  portrait: GuidePhoto;
  supporting?: readonly GuidePhoto[];
  biography?: string;
  languages?: readonly string[];
  regions?: readonly string[];
  specializations?: readonly string[];
  verifiedExperience?: string;
  verifiedQualifications?: readonly string[];
  quote?: string;
  profileHref?: string;
}

export const publishedGuides: readonly PublicGuideProfile[] = [];
