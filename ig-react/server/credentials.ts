import type { Credentials } from './requestHandler.ts'

export function loadCredentials(env: Record<string, string | undefined>): Credentials {
  const { IG_USER_ID, IG_ACCESS_TOKEN, IG_ACCOUNT } = env
  if (!IG_USER_ID || !IG_ACCESS_TOKEN || !IG_ACCOUNT) {
    throw new Error('Define IG_USER_ID, IG_ACCESS_TOKEN and IG_ACCOUNT in the environment (see .env.example)')
  }
  return { userId: IG_USER_ID, accessToken: IG_ACCESS_TOKEN, account: IG_ACCOUNT }
}
