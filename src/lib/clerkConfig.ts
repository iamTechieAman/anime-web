/**
 * Clerk Configuration Utilities
 * Safely inspects Clerk keys and ensures the application degrades gracefully to Guest Mode
 * when authentication keys are missing, invalid, or mismatched with the environment.
 */

export type ClerkKeyType = 'production' | 'development' | 'unconfigured';
export type DeploymentEnv = 'production' | 'preview' | 'development';

/** Validate the encoded frontend API host; never synthesize a fake Clerk key. */
export function validClerkPublishableKey(key: string | undefined): key is string {
  if (!key || !/^pk_(test|live)_[A-Za-z0-9+/=_-]+$/.test(key) || /placeholder|your_/i.test(key)) return false;
  try {
    const payload = key.replace(/^pk_(test|live)_/, '').replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(payload);
    if (!decoded.endsWith('$')) return false;
    const host = decoded.slice(0,-1);
    return /^[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9]+(?:[a-z0-9-]*[a-z0-9])?)+$/i.test(host)
      && !/^(?:none|example|placeholder|localhost)\./i.test(host);
  } catch { return false; }
}

export function getClerkPublishableKey(): string | undefined {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return validClerkPublishableKey(key) ? key : undefined;
}

export function isClerkServerConfigured(): boolean {
  const key = getClerkPublishableKey();
  const secret = process.env.CLERK_SECRET_KEY;
  return !!key && !!secret && /^sk_(?:test|live)_[A-Za-z0-9_-]{20,}$/.test(secret)
    && !/placeholder|your_/i.test(secret) && key.split('_')[1] === secret.split('_')[1];
}

export function getClerkKeyType(): ClerkKeyType {
  const key = getClerkPublishableKey();
  return !key ? 'unconfigured' : key.startsWith('pk_live_') ? 'production' : 'development';
}

export function getDeploymentEnvironment(): DeploymentEnv {
  if (process.env.VERCEL_ENV === 'production' || (!process.env.VERCEL_ENV && process.env.NODE_ENV === 'production')) {
    return 'production';
  }
  if (process.env.VERCEL_ENV === 'preview') {
    return 'preview';
  }
  return 'development';
}

export function isClerkConfigured(): boolean {
  return !!getClerkPublishableKey();
}

export interface ClerkDiagnostics {
  deploymentEnv: DeploymentEnv;
  keyType: ClerkKeyType;
  isConfigured: boolean;
  keyPrefix: string;
  authorizedRedirectPaths: string[];
  publicDomain: string;
  warning: string | null;
}

export function getClerkDiagnostics(): ClerkDiagnostics {
  const deploymentEnv = getDeploymentEnvironment();
  const keyType = getClerkKeyType();
  const isConfigured = isClerkConfigured();
  const envKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || "";
  
  // Safe prefix representation: never leak full key or any secret
  let keyPrefix = "none";
  if (keyType === 'production') keyPrefix = "pk_live_...";
  else if (keyType === 'development') keyPrefix = "pk_test_...";

  let warning: string | null = null;
  if (deploymentEnv === 'production' && keyType === 'development') {
    warning = "Development Clerk key (pk_test_*) is active in a Production deployment. Update to production keys (pk_live_*) in your Vercel Project Settings.";
  } else if (deploymentEnv === 'production' && !isConfigured) {
    warning = "Clerk is unconfigured in Production. Application operates in public Guest Mode.";
  }

  return {
    deploymentEnv,
    keyType,
    isConfigured,
    keyPrefix,
    authorizedRedirectPaths: ['/login', '/register', '/', '/profile'],
    publicDomain: process.env.NEXT_PUBLIC_SITE_URL || 'https://www.toonplayer.in',
    warning,
  };
}
