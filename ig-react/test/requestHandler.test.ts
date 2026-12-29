import { afterEach, expect, it, vi } from 'vitest'
import { getInstagramPosts } from '../server/instagramPosts'
import { clearPostsCache, handleRequest } from '../server/requestHandler'

vi.mock('../server/instagramPosts', () => ({ getInstagramPosts: vi.fn() }))

const credentials = { userId: '123', accessToken: 'secret-token', account: 'some_account' }

afterEach(() => {
  vi.resetAllMocks()
  clearPostsCache()
})

it('passes the after cursor and limit from the query string to getInstagramPosts', async () => {
  vi.mocked(getInstagramPosts).mockResolvedValue({ posts: [], nextCursor: undefined })

  await handleRequest(new Request('http://localhost/api/instagram/posts?after=CURSOR_1&limit=5'), credentials)

  expect(getInstagramPosts).toHaveBeenCalledWith({ ...credentials, after: 'CURSOR_1', limit: 5 })
})

it('returns the page of posts and the next cursor as JSON with status 200', async () => {
  const page = { posts: [{ id: '1', caption: 'Hola', timestamp: '2024-03-05T12:00:00+0000' }], nextCursor: 'CURSOR_2' }
  vi.mocked(getInstagramPosts).mockResolvedValue(page)

  const response = await handleRequest(new Request('http://localhost/api/instagram/posts'), credentials)

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual(page)
})

it('returns 404 for any other path or method', async () => {
  expect((await handleRequest(new Request('http://localhost/other'), credentials)).status).toBe(404)
  expect(
    (
      await handleRequest(new Request('http://localhost/api/instagram/posts', { method: 'POST' }), credentials)
    ).status,
  ).toBe(404)
})

it('returns 502 with the failure message when getInstagramPosts rejects', async () => {
  vi.mocked(getInstagramPosts).mockRejectedValue(new Error('Instagram API responded with HTTP 403: rate limited'))
  vi.spyOn(console, 'error').mockImplementation(() => {})

  const response = await handleRequest(new Request('http://localhost/api/instagram/posts'), credentials)

  expect(response.status).toBe(502)
  expect(await response.json()).toEqual({ message: 'Instagram API responded with HTTP 403: rate limited' })
})
