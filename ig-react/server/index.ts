import { createServer } from 'node:http'
import { loadCredentials } from './credentials.ts'
import { handleRequest } from './requestHandler.ts'

const { PORT = '3002' } = process.env

let credentials
try {
  credentials = loadCredentials(process.env)
} catch (error) {
  console.error((error as Error).message)
  process.exit(1)
}

createServer((request, response) => {
  const webRequest = new Request(new URL(request.url ?? '/', 'http://localhost'), { method: request.method })

  handleRequest(webRequest, credentials).then(async (webResponse) => {
    const body = await webResponse.text()
    response.writeHead(webResponse.status, {
      'Content-Type': webResponse.headers.get('Content-Type') ?? 'application/json',
    })
    response.end(body)
  })
}).listen(Number(PORT), () => console.log(`API listening on http://localhost:${PORT}`))
