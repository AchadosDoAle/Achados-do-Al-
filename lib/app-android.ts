export const ANDROID_PACKAGE = "com.achadodoale.app";
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

/** Link da Play Store com a origem, que aparece em Aquisição de usuários no Play Console. */
export function playStoreComOrigem(origem: string) {
  const referrer = new URLSearchParams({ utm_source: origem, utm_medium: "convite" });
  return `${PLAY_STORE_URL}&referrer=${encodeURIComponent(referrer.toString())}`;
}
