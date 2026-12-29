const GRAPH_API_URL = 'https://graph.facebook.com/v21.0'
const DEFAULT_LIMIT = 12

interface Credentials {
  userId: string
  accessToken: string
  account: string
  after?: string
  limit?: number
}

interface Post {
  id: string
  caption: string
  timestamp: string
}

interface PostsPage {
  posts: Post[]
  nextCursor?: string
}

interface BusinessDiscoveryResponse {
  business_discovery: {
    media: {
      data: { id: string; caption?: string; timestamp: string }[]
      paging?: { cursors?: { after?: string } }
    }
  }
}

interface InstagramErrorResponse {
  error?: { code?: number; message?: string }
}

async function describeRejection(response: Response) {
  const body = (await response.json().catch(() => null)) as InstagramErrorResponse | null
  const reason = body?.error?.message
  return reason
    ? `Instagram API responded with HTTP ${response.status}: ${reason}`
    : `Instagram API responded with HTTP ${response.status}`
}

async function fetchFromInstagram(url: URL) {
  try {
    return await fetch(url)
  } catch (error) {
    // fetch only says "fetch failed"; the useful reason (e.g. a TLS error) is in the cause
    const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error)
    throw new Error(`Could not reach Instagram: ${cause}`, { cause: error })
  }
}

export async function getInstagramPosts({
  userId,
  accessToken,
  account,
  after,
  limit = DEFAULT_LIMIT,
}: Credentials): Promise<PostsPage> {
  const url = new URL(`${GRAPH_API_URL}/${userId}`)
  const mediaFields = `media.limit(${limit})${after ? `.after(${after})` : ''}{id,caption,timestamp}`
  url.searchParams.set('fields', `business_discovery.username(${account}){${mediaFields}}`)
  url.searchParams.set('access_token', accessToken)

  const response = await fetchFromInstagram(url)
  if (!response.ok) throw new Error(await describeRejection(response))

  const body = (await response.json()) as BusinessDiscoveryResponse
  const { data, paging } = body.business_discovery.media
  return {
    posts: data.map(({ id, caption = '', timestamp }) => ({ id, caption, timestamp })),
    nextCursor: paging?.cursors?.after,
  }
}
