const runtimeEnv = import.meta.env ?? {};
const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173';

function env(name, fallback = '') {
  const value = runtimeEnv[name];
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

const appMode = env('VITE_APP_MODE', 'demo').toLowerCase();

export const appConfig = {
  mode: appMode,
  isCloud: appMode === 'cloud',
  apiBaseUrl: env('VITE_API_BASE_URL'),
  oidc: {
    authority: env('VITE_YANDEX_OIDC_AUTHORITY'),
    metadataUrl: env('VITE_YANDEX_OIDC_METADATA_URL'),
    clientId: env('VITE_YANDEX_OIDC_CLIENT_ID'),
    redirectUri: env('VITE_YANDEX_OIDC_REDIRECT_URI', `${appOrigin}/auth/callback`),
    postLogoutRedirectUri: env('VITE_YANDEX_OIDC_POST_LOGOUT_URI', `${appOrigin}/login`),
    scope: 'openid email profile groups',
  },
};

export function validateCloudConfig() {
  if (!appConfig.isCloud) return [];
  const missing = [];
  if (!appConfig.apiBaseUrl) missing.push('VITE_API_BASE_URL');
  if (!appConfig.oidc.authority) missing.push('VITE_YANDEX_OIDC_AUTHORITY');
  if (!appConfig.oidc.clientId) missing.push('VITE_YANDEX_OIDC_CLIENT_ID');
  return missing;
}
