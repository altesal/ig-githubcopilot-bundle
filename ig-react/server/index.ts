import { createServer } from 'node:http'
import { handleRequest } from './requestHandler.ts'

const { IG_USER_ID, IG_ACCESS_TOKEN, IG_ACCOUNT, PORT = '3001' } = process.env

if (!IG_USER_ID || !IG_ACCESS_TOKEN || !IG_ACCOUNT) {
  console.error('Define IG_USER_ID, IG_ACCESS_TOKEN and IG_ACCOUNT in .env (see .env.example)')
  process.exit(1)
}

const credentials = { userId: IG_USER_ID, accessToken: IG_ACCESS_TOKEN, account: IG_ACCOUNT }

createServer((request, response) => {
  handleRequest(request, credentials).then(({ status, body }) => {
    response.writeHead(status, { 'Content-Type': 'application/json' }).end(body === null ? undefined : JSON.stringify(body))
  })
}).listen(Number(PORT), () => console.log(`API listening on http://localhost:${PORT}`))
