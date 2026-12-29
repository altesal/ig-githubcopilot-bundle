import { useEffect, useRef, useState } from 'react'
import './App.css'

interface Post {
  id: string
  caption: string
  timestamp: string
}

interface PostsPage {
  posts: Post[]
  nextCursor?: string
}

const MAX_CAPTION_LENGTH = 256
const DEFAULT_POSTS_PER_PAGE = 12

function getPostsPerPage() {
  const configured = Number(import.meta.env.VITE_POSTS_PER_PAGE)
  return Number.isInteger(configured) && configured > 0 ? configured : DEFAULT_POSTS_PER_PAGE
}

function formatCaption(caption: string) {
  if (caption.length <= MAX_CAPTION_LENGTH) return caption
  return caption.slice(0, MAX_CAPTION_LENGTH) + '…'
}

async function readFailure(response: Response) {
  const body = (await response.json().catch(() => null)) as { message?: string } | null
  return body?.message ?? `HTTP ${response.status}`
}

function fetchPostsPage(after?: string) {
  const params = new URLSearchParams({ limit: String(getPostsPerPage()) })
  if (after) params.set('after', after)

  return fetch(`/api/instagram/posts?${params}`).then(async (response) => {
    if (!response.ok) throw new Error(await readFailure(response))
    return response.json() as Promise<PostsPage>
  })
}

function App() {
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [posts, setPosts] = useState<Post[]>([])
  const [nextCursor, setNextCursor] = useState<string | undefined>(undefined)
  const [failure, setFailure] = useState<string | null>(null)
  const hasRequestedInitialPage = useRef(false)

  useEffect(() => {
    // React StrictMode intentionally re-invokes effects in development to surface
    // missing cleanups; without this guard that would fetch the first page twice.
    if (hasRequestedInitialPage.current) return
    hasRequestedInitialPage.current = true

    fetchPostsPage()
      .then((page) => {
        setPosts(page.posts)
        setNextCursor(page.nextCursor)
      })
      .catch((error: unknown) => {
        console.error('Failed to fetch Instagram posts:', error)
        setFailure(error instanceof Error ? error.message : 'Error desconocido')
      })
      .finally(() => setIsLoading(false))
  }, [])

  function loadMore() {
    setIsLoadingMore(true)
    fetchPostsPage(nextCursor)
      .then((page) => {
        setPosts((current) => [...current, ...page.posts])
        setNextCursor(page.nextCursor)
      })
      .catch((error: unknown) => {
        console.error('Failed to fetch more Instagram posts:', error)
        setFailure(error instanceof Error ? error.message : 'Error desconocido')
      })
      .finally(() => setIsLoadingMore(false))
  }

  return (
    <main>
      <h1>Posts de Instagram - BUNDLE</h1>
      {isLoading && <p role="status">Cargando publicaciones...</p>}
      {failure && <p role="alert">No se pudieron cargar las publicaciones: {failure}</p>}
      <ul>
        {posts.map((post) => (
          <li key={post.id}>
            <time dateTime={post.timestamp}>
              {new Date(post.timestamp).toLocaleDateString('es-ES')}
            </time>
            <p>{formatCaption(post.caption)}</p>
          </li>
        ))}
      </ul>
      {nextCursor && (
        <button type="button" onClick={loadMore} disabled={isLoadingMore}>
          Mostrar más
        </button>
      )}
    </main>
  )
}

export default App
