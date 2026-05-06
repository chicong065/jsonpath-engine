// scripts/sync-cts.ts
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const PINNED_COMMIT = 'b9d7153e58711ad38bb8e35ece69c13f4b2f7d63'
const UPSTREAM_BASE = 'https://raw.githubusercontent.com/jsonpath-standard/jsonpath-compliance-test-suite'

const FIXTURE_DIR = resolve(process.cwd(), 'tests/compliance/fixtures')

const TARGETS: ReadonlyArray<{ readonly upstreamPath: string; readonly localPath: string }> = [
  { upstreamPath: 'cts.json', localPath: 'cts.json' },
  { upstreamPath: 'LICENSE', localPath: 'LICENSE' },
]

async function fetchToFile(remoteUrl: string, localPath: string): Promise<void> {
  const response = await fetch(remoteUrl)
  if (!response.ok) {
    throw new Error(`fetch failed for ${remoteUrl}: ${response.status} ${response.statusText}`)
  }
  const body = Buffer.from(await response.arrayBuffer())
  await writeFile(localPath, body)
}

async function main(): Promise<void> {
  await mkdir(FIXTURE_DIR, { recursive: true })

  for (const target of TARGETS) {
    const url = `${UPSTREAM_BASE}/${PINNED_COMMIT}/${target.upstreamPath}`
    const local = resolve(FIXTURE_DIR, target.localPath)
    console.log(`fetching ${url}`)
    await fetchToFile(url, local)
    console.log(`  wrote ${local}`)
  }

  const pin = {
    commit: PINNED_COMMIT,
    upstream: 'https://github.com/jsonpath-standard/jsonpath-compliance-test-suite',
    syncedAt: new Date().toISOString(),
  }
  await writeFile(resolve(FIXTURE_DIR, 'cts-pin.json'), JSON.stringify(pin, null, 2) + '\n')
  console.log(`  wrote ${resolve(FIXTURE_DIR, 'cts-pin.json')}`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
