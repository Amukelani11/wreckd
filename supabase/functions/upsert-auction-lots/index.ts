import 'jsr:@supabase/functions-js/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'

type AuctionLot = {
  lot_id: string
  source_id: string
  source_url: string
  make: string | null
  model: string | null
  year: number | null
  mileage: number | null
  transmission: string | null
  fuel_type: string | null
  drive_type: string | null
  vehicle_code: string | null
  has_keys: string | null
  starts: string | null
  has_battery: string | null
  auction_house_name: string
  auction_type: string | null
  auction_date: string | null
  auction_start_time: string | null
  auction_close_time: string | null
  auction_event_name: string | null
  auction_location: string | null
  province: string | null
  lot_number: string | null
  photo_urls: string[]
  scraped_at: string | null
  is_active: boolean
}

type ScrapePayload = {
  sourceId: string
  sourceName?: string
  crawlDelayMs?: number
  startedAt?: string
  finishedAt?: string
  discoveredCount?: number
  errorCount?: number
  errors?: Array<{ url?: string; message?: string }>
  metadata?: Record<string, unknown>
  lots: AuctionLot[]
}

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  }
)

function jsonResponse(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function describeError(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  if (error && typeof error === 'object') {
    const maybeMessage = Reflect.get(error, 'message')
    const maybeCode = Reflect.get(error, 'code')
    const maybeDetails = Reflect.get(error, 'details')
    const maybeHint = Reflect.get(error, 'hint')

    if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
      const parts = [maybeMessage.trim()]
      if (typeof maybeCode === 'string' && maybeCode.trim()) {
        parts.push(`code=${maybeCode.trim()}`)
      }
      if (typeof maybeDetails === 'string' && maybeDetails.trim()) {
        parts.push(`details=${maybeDetails.trim()}`)
      }
      if (typeof maybeHint === 'string' && maybeHint.trim()) {
        parts.push(`hint=${maybeHint.trim()}`)
      }
      return parts.join(' | ')
    }

    try {
      return JSON.stringify(error)
    } catch {
      return 'Unknown error'
    }
  }

  return typeof error === 'string' && error.trim() ? error : 'Unknown error'
}

function sanitizeLot(lot: AuctionLot) {
  const photoUrls = Array.isArray(lot.photo_urls) ? lot.photo_urls.slice(0, 10) : []

  return {
    lot_id: lot.lot_id,
    source_id: lot.source_id,
    source_url: lot.source_url,
    make: lot.make ?? null,
    model: lot.model ?? null,
    year: lot.year ?? null,
    mileage: lot.mileage ?? null,
    transmission: lot.transmission ?? null,
    fuel_type: lot.fuel_type ?? null,
    drive_type: lot.drive_type ?? null,
    vehicle_code: lot.vehicle_code ?? null,
    has_keys: lot.has_keys ?? null,
    starts: lot.starts ?? null,
    has_battery: lot.has_battery ?? null,
    auction_house_name: lot.auction_house_name,
    auction_type: lot.auction_type ?? null,
    auction_date: lot.auction_date ?? null,
    auction_start_time: lot.auction_start_time ?? null,
    auction_close_time: lot.auction_close_time ?? null,
    auction_event_name: lot.auction_event_name ?? null,
    auction_location: lot.auction_location ?? null,
    province: lot.province ?? null,
    lot_number: lot.lot_number ?? null,
    photo_urls: photoUrls,
    scraped_at: lot.scraped_at ?? new Date().toISOString(),
    is_active: typeof lot.is_active === 'boolean' ? lot.is_active : true,
  }
}

async function fetchExistingLotIds(sourceId: string, lotIds: string[]) {
  if (!lotIds.length) {
    return new Set<string>()
  }

  const { data, error } = await supabase
    .from('auction_lots')
    .select('lot_id')
    .eq('source_id', sourceId)
    .in('lot_id', lotIds)

  if (error) throw error
  return new Set((data ?? []).map((row) => row.lot_id))
}

async function expireOldLots() {
  const todayIsoDate = new Date().toISOString().slice(0, 10)
  const { data, error } = await supabase
    .from('auction_lots')
    .update({ is_active: false })
    .lt('auction_date', todayIsoDate)
    .eq('is_active', true)
    .select('id')

  if (error) throw error
  return data?.length ?? 0
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed' })
  }

  const expectedSecret = Deno.env.get('WRECKD_SCRAPER_SECRET')
  const providedSecret = req.headers.get('x-wreckd-scraper-secret')

  if (!expectedSecret) {
    return jsonResponse(500, { error: 'WRECKD_SCRAPER_SECRET is not configured' })
  }

  if (!providedSecret || providedSecret !== expectedSecret) {
    return jsonResponse(401, { error: 'Unauthorized' })
  }

  let logId: string | null = null

  try {
    const payload = (await req.json()) as ScrapePayload

    if (!payload.sourceId || !Array.isArray(payload.lots)) {
      return jsonResponse(400, { error: 'sourceId and lots are required' })
    }

    const startedAt = payload.startedAt ?? new Date().toISOString()
    const finishedAt = payload.finishedAt ?? new Date().toISOString()
    const sanitizedLots = payload.lots.map(sanitizeLot)

    const logStart = await supabase
      .from('scrape_logs')
      .insert({
        source_id: payload.sourceId,
        status: 'running',
        started_at: startedAt,
        crawl_delay_ms: payload.crawlDelayMs ?? null,
        metadata: {
          source_name: payload.sourceName ?? payload.sourceId,
          writer: 'edge-function',
          ...(payload.metadata ?? {}),
        },
      })
      .select('id')
      .single()

    if (logStart.error) throw logStart.error
    logId = logStart.data.id

    let insertedCount = 0
    let updatedCount = 0

    if (sanitizedLots.length > 0) {
      const existingLotIds = await fetchExistingLotIds(
        payload.sourceId,
        sanitizedLots.map((lot) => lot.lot_id)
      )

      const { error } = await supabase.from('auction_lots').upsert(sanitizedLots, {
        onConflict: 'lot_id,source_id',
      })

      if (error) throw error

      for (const lot of sanitizedLots) {
        if (existingLotIds.has(lot.lot_id)) {
          updatedCount += 1
        } else {
          insertedCount += 1
        }
      }
    }

    const expiredCount = await expireOldLots()

    const logFinish = await supabase
      .from('scrape_logs')
      .update({
        status: payload.errorCount && payload.errorCount > 0 ? 'completed_with_errors' : 'completed',
        finished_at: finishedAt,
        discovered_count: payload.discoveredCount ?? sanitizedLots.length,
        scraped_count: sanitizedLots.length,
        inserted_count: insertedCount,
        updated_count: updatedCount,
        error_count: payload.errorCount ?? 0,
        message: payload.errors?.[0]?.message ?? null,
        metadata: {
          source_name: payload.sourceName ?? payload.sourceId,
          writer: 'edge-function',
          errors: (payload.errors ?? []).slice(0, 20),
          ...(payload.metadata ?? {}),
        },
      })
      .eq('id', logId)

    if (logFinish.error) throw logFinish.error

    return jsonResponse(200, {
      ok: true,
      logId,
      insertedCount,
      updatedCount,
      expiredCount,
    })
  } catch (error) {
    if (logId) {
      await supabase
        .from('scrape_logs')
        .update({
          status: 'failed',
          finished_at: new Date().toISOString(),
          error_count: 1,
          message: describeError(error),
          metadata: {
            writer: 'edge-function',
          },
        })
        .eq('id', logId)
    }

    return jsonResponse(500, {
      error: describeError(error),
    })
  }
})
