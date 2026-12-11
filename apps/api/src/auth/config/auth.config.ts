export type AuthConfig = {
  baseURL: string;
  secret: string;
  trustedOrigins: string[];
  production?: boolean;
};

export function readRuntimeConfig() {
  const mode = process.env.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(mode)) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }
  const port = Number(process.env.PORT ?? '4000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer from 1 to 65535.');
  }
  return { production: mode === 'production', port };
}

export function readAuthConfig(): AuthConfig {
  const { production } = readRuntimeConfig();
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('BETTER_AUTH_SECRET must contain at least 32 characters.');
  }

  const rawURL = process.env.BETTER_AUTH_URL;
  if (!rawURL) throw new Error('BETTER_AUTH_URL must be the API origin.');
  const url = new URL(rawURL);
  if (
    url.href !== url.origin + '/' ||
    !['http:', 'https:'].includes(url.protocol) ||
    (production && url.protocol !== 'https:')
  ) {
    throw new Error(
      'BETTER_AUTH_URL must be an origin and use HTTPS in production.',
    );
  }

  const allowlist = process.env.BETTER_AUTH_TRUSTED_ORIGINS;
  const frontend = process.env.FRONTEND_URL?.trim();
  if (production && allowlist === undefined && !frontend) {
    throw new Error(
      'Set FRONTEND_URL or BETTER_AUTH_TRUSTED_ORIGINS, or explicitly set the allowlist to an empty string for same-origin deployments.',
    );
  }
  const configured =
    allowlist?.split(',') ??
    (frontend
      ? [frontend]
      : ['http://localhost:3000', 'http://localhost:3001']);
  const origins = configured.map((value) => value.trim()).filter(Boolean);
  const trustedOrigins = [
    ...new Set(
      origins.map((origin) => {
        const parsed = new URL(origin);
        if (
          (origin !== parsed.origin && origin !== parsed.origin + '/') ||
          !['http:', 'https:'].includes(parsed.protocol) ||
          (production && parsed.protocol !== 'https:')
        ) {
          throw new Error(
            'Frontend origins must be exact HTTP(S) origins and use HTTPS in production.',
          );
        }
        return parsed.origin;
      }),
    ),
  ];
  return { baseURL: url.origin, secret, trustedOrigins, production };
}
