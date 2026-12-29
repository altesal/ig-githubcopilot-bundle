import { loadCredentials } from '../../server/credentials.ts'
import { handleRequest } from '../../server/requestHandler.ts'

// Runs as a Vercel Edge Function: a stateless Web-standard Request/Response handler,
// not a long-lived Node process, so it must never call process.exit.
export const config = { runtime: 'edge' }

export default async function handler(request: Request): Promise<Response> {
  try {
    return await handleRequest(request, loadCredentials(process.env))
  } catch (error) {
    console.error('Instagram credentials are not configured:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return Response.json({ message }, { status: 500 })
  }
}
