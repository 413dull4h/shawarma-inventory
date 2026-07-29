import { UserManager, WebStorageStateStore } from 'oidc-client-ts';
import { appConfig } from '../config.js';

let manager;

function getManager() {
  if (!appConfig.isCloud) return null;
  if (!manager) {
    manager = new UserManager({
      authority: appConfig.oidc.authority,
      metadataUrl: appConfig.oidc.metadataUrl || undefined,
      client_id: appConfig.oidc.clientId,
      redirect_uri: appConfig.oidc.redirectUri,
      post_logout_redirect_uri: appConfig.oidc.postLogoutRedirectUri,
      response_type: 'code',
      scope: appConfig.oidc.scope,
      automaticSilentRenew: false,
      loadUserInfo: true,
      userStore: new WebStorageStateStore({ store: window.localStorage }),
    });
  }
  return manager;
}

export async function getOidcUser() {
  const current = await getManager()?.getUser();
  return current && !current.expired ? current : null;
}

export async function startOidcLogin(returnTo = '/dashboard') {
  sessionStorage.setItem('shawarma-return-to', returnTo);
  await getManager().signinRedirect();
}

export async function finishOidcLogin() {
  return getManager().signinRedirectCallback();
}

export async function startOidcLogout() {
  await getManager().signoutRedirect();
}

export async function getApiToken() {
  const user = await getOidcUser();
  // API Gateway's JWT authorizer validates the signed OIDC ID token.
  return user?.id_token || '';
}
