import { expect, it } from 'vitest'
import { loadCredentials } from '../server/credentials'

const validEnv = { IG_USER_ID: '123', IG_ACCESS_TOKEN: 'secret-token', IG_ACCOUNT: 'some_account' }

it('reads the Instagram credentials from the environment', () => {
  expect(loadCredentials(validEnv)).toEqual({ userId: '123', accessToken: 'secret-token', account: 'some_account' })
})

it.each(['IG_USER_ID', 'IG_ACCESS_TOKEN', 'IG_ACCOUNT'])('throws when %s is missing', (missingVar) => {
  const env = { ...validEnv, [missingVar]: undefined }

  expect(() => loadCredentials(env)).toThrow(/IG_USER_ID, IG_ACCESS_TOKEN and IG_ACCOUNT/)
})
