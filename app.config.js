// Extends app.json. The build number comes from CI so that every APK has a higher
// Android versionCode than the one before it and installs over it as an update.
module.exports = ({ config }) => {
  const build = Number(process.env.EXPO_PUBLIC_BUILD_NUMBER);
  if (!Number.isInteger(build) || build <= 0) return config;
  return { ...config, android: { ...config.android, versionCode: build } };
};
