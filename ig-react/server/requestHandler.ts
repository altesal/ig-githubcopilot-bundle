import { getInstagramPosts } from './instagramPosts.ts'

export interface Credentials {
  userId: string
  accessToken: string
  account: string
}

const CACHE_TTL_MS = 60_000
const pageCache = new Map<string, { expiresAt: number; page: Awaited<ReturnType<typeof getInstagramPosts>> }>()

/** Exposed only for tests, so cached pages from one test don't leak into another. */
export function clearPostsCache() {
  pageCache.clear()
}

export async function handleRequest(request: Request, credentials: Credentials): Promise<Response> {
  const requestUrl = new URL(request.url)
  if (request.method !== 'GET' || requestUrl.pathname !== '/api/instagram/posts') {
    return new Response(null, { status: 404 })
  }

  const after = requestUrl.searchParams.get('after') ?? undefined
  const limitParam = requestUrl.searchParams.get('limit')
  const limit = limitParam ? Number(limitParam) : undefined

  const cacheKey = `${after ?? ''}:${limit ?? ''}`
  const cached = pageCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return Response.json(cached.page)
  }

  try {
    const page = await getInstagramPosts({ ...credentials, after, limit })
    pageCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, page })
    return Response.json(page)
  } catch (error) {
    console.error('Failed to fetch Instagram posts:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Response.json({ message }, { status: 502 })
  }
}
