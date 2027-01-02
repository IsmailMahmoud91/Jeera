const { existsSync } = require('fs');
const { join } = require('path');

// The address of our Firebase project, which Android needs to receive notifications. CI writes
// it from the repository secret GOOGLE_SERVICES_JSON. Without it the app still builds and runs,
// only without notifications.
const GOOGLE_SERVICES = './google-services.json';

// Extends app.json. The build number comes from CI so that every APK has a higher
// Android versionCode than the one before it and installs over it as an update.
module.exports = ({ config }) => {
  const build = Number(process.env.EXPO_PUBLIC_BUILD_NUMBER);
  return {
    ...config,
    android: {
      ...config.android,
      ...(Number.isInteger(build) && build > 0 ? { versionCode: build } : {}),
      ...(existsSync(join(__dirname, GOOGLE_SERVICES)) ? { googleServicesFile: GOOGLE_SERVICES } : {}),
    },
  };
};
