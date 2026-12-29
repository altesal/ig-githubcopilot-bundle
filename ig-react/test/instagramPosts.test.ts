import { afterEach, expect, it, vi } from 'vitest'
import { getInstagramPosts } from '../server/instagramPosts'

const credentials = { userId: '123', accessToken: 'secret-token', account: 'some_account' }

afterEach(() => {
  vi.unstubAllGlobals()
})

it('returns id, caption and timestamp of the posts of the requested account', async () => {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(
      Response.json({
        business_discovery: {
          media: {
            data: [
              { id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000', like_count: 3 },
              { id: '2', timestamp: '2024-03-04T12:00:00+0000' },
            ],
          },
        },
      }),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  const page = await getInstagramPosts(credentials)

  expect(page.posts).toEqual([
    { id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' },
    { id: '2', caption: '', timestamp: '2024-03-04T12:00:00+0000' },
  ])
  const requestedUrl = new URL(String(fetchMock.mock.calls[0]?.[0]))
  expect(requestedUrl.pathname).toContain('/123')
  expect(requestedUrl.searchParams.get('fields')).toContain('business_discovery.username(some_account)')
  expect(requestedUrl.searchParams.get('access_token')).toBe('secret-token')
})

it('requests a single page using the given limit and cursor, and returns the cursor of the next page', async () => {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(
      Response.json({
        business_discovery: {
          media: {
            data: [{ id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' }],
            paging: { cursors: { after: 'NEXT_CURSOR' } },
          },
        },
      }),
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  const page = await getInstagramPosts({ ...credentials, after: 'CURRENT_CURSOR', limit: 5 })

  expect(page.posts).toEqual([{ id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' }])
  expect(page.nextCursor).toBe('NEXT_CURSOR')
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const fields = new URL(String(fetchMock.mock.calls[0]?.[0])).searchParams.get('fields')
  expect(fields).toContain('media.limit(5)')
  expect(fields).toContain('.after(CURRENT_CURSOR)')
})

it('has no next cursor when Instagram reports no more pages', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() =>
      Promise.resolve(
        Response.json({
          business_discovery: { media: { data: [], paging: {} } },
        }),
      ),
    ),
  )

  const page = await getInstagramPosts(credentials)

  expect(page.nextCursor).toBeUndefined()
})

  it('fails with the reason given by Instagram, without leaking the access token', async () => {
    const instagramError = { error: { code: 190, message: 'Invalid OAuth access token' } }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json(instagramError, { status: 400 }))),
    )

  const error = await getInstagramPosts(credentials).catch((e: unknown) => e)

  expect(error).toBeInstanceOf(Error)
  expect((error as Error).message).toContain('400')
    expect((error as Error).message).toContain('Invalid OAuth access token')
  expect((error as Error).message).not.toContain('secret-token')
})

  it('fails with the underlying cause when Instagram cannot be reached', async () => {
    const networkError = new TypeError('fetch failed', {
      cause: new Error('self-signed certificate in certificate chain'),
    })
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(networkError)))

    const error = await getInstagramPosts(credentials).catch((e: unknown) => e)

    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toContain('self-signed certificate in certificate chain')
  })
