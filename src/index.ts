import express from 'express'
import { router } from './api/routes'

// ─── App Bootstrap ────────────────────────────────────────────────────────────

const app = express()
const PORT = process.env.PORT ?? 3000

app.use(express.json())

// Mount all routes under /api/v1 — versioning from day one is good practice
app.use('/api/v1', router)

// 404 handler for unmatched routes
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' })
})

app.listen(PORT, () => {
  console.log(`[Server] Scraping API running on http://localhost:${PORT}`)
  console.log(`[Server] Endpoints:`)
  console.log(`  POST   /api/v1/scrape`)
  console.log(`  GET    /api/v1/jobs/:id`)
  console.log(`  GET    /api/v1/queue/stats`)
  console.log(`  GET    /api/v1/health`)
})

export { app }
