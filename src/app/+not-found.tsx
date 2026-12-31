import { Redirect } from 'expo-router';

/** Any unknown link (old deep link, mistyped web address) lands on the splash, which routes onward. */
export default function NotFound() {
  return <Redirect href="/" />;
}
