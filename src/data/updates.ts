/**
 * Finds out whether a newer Android build than the installed one has been published.
 *
 * CI uploads each APK to a public Supabase Storage bucket ("releases") together with a
 * small latest.json describing it. The installed app knows its own build number from
 * its Android versionCode, which CI sets at build time.
 */
import * as Application from 'expo-application';

export type AvailableUpdate = { build: number; url: string };

const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
// The installed APK's own number. It must come from the native app, not from the
// JavaScript bundle, because over-the-air updates replace the bundle but not the APK.
const current = Number(Application.nativeBuildVersion ?? process.env.EXPO_PUBLIC_BUILD_NUMBER);

/** Resolves to the newer build, or null when up to date, offline, or not a CI build. */
export async function checkForUpdate(): Promise<AvailableUpdate | null> {
  if (!base || !Number.isInteger(current) || current <= 0) return null;
  try {
    // The timestamp keeps a cached copy of the file from hiding a new release.
    const response = await fetch(`${base}/storage/v1/object/public/releases/latest.json?t=${Date.now()}`);
    if (!response.ok) return null;
    const latest: unknown = await response.json();
    if (typeof latest !== 'object' || latest === null) return null;
    const { build, url } = latest as { build?: unknown; url?: unknown };
    if (typeof build !== 'number' || typeof url !== 'string') return null;
    // Only ever send people to a file in this project's own storage.
    if (!url.startsWith(`${base}/storage/v1/object/public/releases/`)) return null;
    return build > current ? { build, url } : null;
  } catch {
    return null;
  }
}
