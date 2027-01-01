const { withAndroidManifest } = require('expo/config-plugins');

// Android only lets an app see and launch another app it has declared. These are the
// two WhatsApp apps, so "افتح واتساب" can open whichever one is installed.
const WHATSAPP_PACKAGES = ['com.whatsapp', 'com.whatsapp.w4b'];

const withWhatsAppQueries = (config) =>
  withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    const queries = manifest.queries?.[0] ?? {};
    const declared = new Set((queries.package ?? []).map((p) => p.$['android:name']));
    queries.package = [
      ...(queries.package ?? []),
      ...WHATSAPP_PACKAGES.filter((name) => !declared.has(name)).map((name) => ({ $: { 'android:name': name } })),
    ];
    manifest.queries = [queries];
    return mod;
  });

// Extends app.json. The build number comes from CI so that every APK has a higher
// Android versionCode than the one before it and installs over it as an update.
module.exports = ({ config }) => {
  const build = Number(process.env.EXPO_PUBLIC_BUILD_NUMBER);
  const withBuild =
    Number.isInteger(build) && build > 0 ? { ...config, android: { ...config.android, versionCode: build } } : config;
  return withWhatsAppQueries(withBuild);
};
