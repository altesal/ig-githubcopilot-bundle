import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import App from '../src/App'

interface Post {
  id: string
  caption: string
  timestamp: string
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

function stubSinglePage(posts: Post[], nextCursor?: string) {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(Response.json({ posts, nextCursor }))))
}

function makePosts(count: number, startAt = 1) {
  return Array.from({ length: count }, (_, index) => ({
    id: String(startAt + index),
    caption: `Post ${startAt + index}`,
    timestamp: '2024-03-05T12:00:00+0000',
  }))
}

it('shows the date and the first 256 characters of each post', async () => {
  const longCaption = 'a'.repeat(256) + 'b'.repeat(50)
  stubSinglePage([
    { id: '1', caption: 'Primer post', timestamp: '2024-03-05T12:00:00+0000' },
    { id: '2', caption: longCaption, timestamp: '2024-03-04T12:00:00+0000' },
  ])

  render(<App />)

  expect(await screen.findByText('Primer post')).toBeInTheDocument()
  expect(screen.getByText('5/3/2024')).toBeInTheDocument()
  expect(screen.getByText('4/3/2024')).toBeInTheDocument()
  expect(screen.getByText('a'.repeat(256) + '…')).toBeInTheDocument()
  expect(screen.queryByText(/b/)).not.toBeInTheDocument()
  expect(screen.queryByText('Cargando publicaciones...')).not.toBeInTheDocument()
})

it('shows the reason of the failure when the posts cannot be loaded', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(Response.json({ message: 'Invalid OAuth access token' }, { status: 502 }))),
  )
  vi.spyOn(console, 'error').mockImplementation(() => {})

  render(<App />)

  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid OAuth access token')
  expect(screen.queryByText('Cargando publicaciones...')).not.toBeInTheDocument()
})

it('shows the HTTP status when the failure has no reason', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 500 }))))
  vi.spyOn(console, 'error').mockImplementation(() => {})

  render(<App />)

  expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 500')
})

it('requests only one page of posts at a time, asking for the next page only when clicking "Mostrar más"', async () => {
  const fetchMock = vi.fn<typeof fetch>((input) => {
    const url = new URL(String(input), 'http://localhost')
    if (url.searchParams.get('after') === 'CURSOR_1') {
      return Promise.resolve(Response.json({ posts: makePosts(1, 13), nextCursor: undefined }))
    }
    return Promise.resolve(Response.json({ posts: makePosts(12), nextCursor: 'CURSOR_1' }))
  })
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  expect(await screen.findByText('Post 1')).toBeInTheDocument()
  expect(screen.getByText('Post 12')).toBeInTheDocument()
  expect(screen.queryByText('Post 13')).not.toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledTimes(1)
  const firstUrl = new URL(String(fetchMock.mock.calls[0]?.[0]), 'http://localhost')
  expect(firstUrl.searchParams.get('limit')).toBe('12')
  expect(firstUrl.searchParams.has('after')).toBe(false)

  await userEvent.click(screen.getByRole('button', { name: 'Mostrar más' }))

  expect(await screen.findByText('Post 13')).toBeInTheDocument()
  expect(screen.getByText('Post 1')).toBeInTheDocument()
  expect(fetchMock).toHaveBeenCalledTimes(2)
  const secondUrl = new URL(String(fetchMock.mock.calls[1]?.[0]), 'http://localhost')
  expect(secondUrl.searchParams.get('after')).toBe('CURSOR_1')
  expect(secondUrl.searchParams.get('limit')).toBe('12')
  expect(screen.queryByRole('button', { name: 'Mostrar más' })).not.toBeInTheDocument()
})

it('uses VITE_POSTS_PER_PAGE from .env as the requested page size', async () => {
  vi.stubEnv('VITE_POSTS_PER_PAGE', '5')
  stubSinglePage(makePosts(5), undefined)

  render(<App />)

  await screen.findByText('Post 1')
  const fetchMock = vi.mocked(fetch)
  const requestedUrl = new URL(String(fetchMock.mock.calls[0]?.[0]), 'http://localhost')
  expect(requestedUrl.searchParams.get('limit')).toBe('5')
})

it('requests the initial page only once even under React StrictMode (which re-invokes effects in development)', async () => {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(Response.json({ posts: makePosts(1), nextCursor: undefined })),
  )
  vi.stubGlobal('fetch', fetchMock)

  render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

  await screen.findByText('Post 1')

  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('shows a loading message while posts are being fetched', () => {
  const fetchMock = vi.fn<typeof fetch>(() => new Promise<Response>(() => {}))
  vi.stubGlobal('fetch', fetchMock)

  render(<App />)

  const requestedUrl = new URL(String(fetchMock.mock.calls[0]?.[0]), 'http://localhost')
  expect(requestedUrl.pathname).toBe('/api/instagram/posts')
  expect(screen.getByText('Cargando publicaciones...')).toBeInTheDocument()
})
