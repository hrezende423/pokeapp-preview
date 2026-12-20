/**
 * verify:curated -- the curated-data pipeline (scripts/build-curated.mjs), browser-free.
 *
 * 1. The real datasets pass every check.
 * 2. Each invalid fixture in scripts/curated/__fixtures__/ fails, for the
 *    expected reason, at the expected file, record id and JSON pointer -- through
 *    the function and through the CLI (exit 1).
 * 3. The committed outputs in public/data/curated/ are byte-identical to a fresh build.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { CURATED_ROOT, OUT_DIR, buildCurated, curatedTypes } from './build-curated.mjs'

const failures = []
const hr = (t) => console.log(`\n${'='.repeat(78)}\n${t}\n${'='.repeat(78)}`)
function check(label, ok, detail = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
  if (!ok) failures.push(label)
}

const FIXTURES = join(CURATED_ROOT, '__fixtures__')
const EXPECTED_TYPES = ['achievements', 'glossary', 'milestones', 'nuzlocke-areas', 'nuzlocke-unlocks', 'ribbons']
// Types that still hold only placeholders. The Nuzlocke types carry real, sourced records.
const PLACEHOLDER_TYPES = ['milestones']

hr('1. THE REAL DATASETS PASS')
const real = buildCurated()
{
  check(`the types are ${EXPECTED_TYPES.join(', ')}`, JSON.stringify(curatedTypes()) === JSON.stringify(EXPECTED_TYPES), curatedTypes().join(', '))
  check('no violations', real.violations.length === 0, real.violations.map((v) => `${v.file} ${v.pointer} ${v.message}`).join('; '))
  for (const type of EXPECTED_TYPES) {
    const records = JSON.parse(real.outputs.get(type) ?? '{"records":[]}').records
    check(`${type}: at least one record`, records.length > 0, `${records.length}`)
    // The glossary holds real, sourced records since W4-4 (2026-12-19).
    if (type === 'glossary') {
      check('glossary: no record is an example, every one names its source and category', records.every((r) => r.example !== true && r.source && r.category), `${records.length} terms`)
      check('glossary: about 40 terms in seven categories (owner default 16)', records.length >= 35 && new Set(records.map((r) => r.category)).size === 7, `${records.length} / ${new Set(records.map((r) => r.category)).size}`)
      const ids = new Set(records.map((r) => r.id))
      const dangling = records.flatMap((r) => (r.related ?? []).filter((x) => !ids.has(x)).map((x) => `${r.id}→${x}`))
      check('glossary: every "related" id exists', dangling.length === 0, dangling.join(', '))
    } else if (type === 'ribbons') {
      // Real, sourced records since W4-2 (2026-12-19): Bulbapedia's per-game locations.
      const earnable = (game) => records.filter((r) => Object.values(r.generations ?? {}).some((g) => (g.games ?? []).includes(game))).length
      check('ribbons: no record is an example, every one names its source and group', records.every((r) => r.example !== true && r.source && r.group))
      check('ribbons: earnable per game — RS 25, Emerald 25, FRLG 1, DPPt 39, HGSS 15', earnable('ruby-sapphire') === 25 && earnable('emerald') === 25 && earnable('firered-leafgreen') === 1 && earnable('platinum') === 39 && earnable('heartgold-soulsilver') === 15, ['ruby-sapphire', 'emerald', 'firered-leafgreen', 'platinum', 'heartgold-soulsilver'].map(earnable).join('/'))
      check('ribbons: event ribbons are earnable nowhere (listed, not counted)', records.filter((r) => r.group === 'event').every((r) => Object.values(r.generations).every((g) => (g.games ?? []).length === 0)))
    } else if (type === 'achievements') {
      // Real records since W4-3 (2026-12-20): each a coded rule over saved data (owner default 35).
      check('achievements: about 20, none an example, every one names its rule and source', records.length >= 18 && records.every((r) => r.example !== true && r.rule && r.source), `${records.length}`)
    } else if (PLACEHOLDER_TYPES.includes(type)) check(`${type}: every record is marked "example": true (no real data yet)`, records.every((r) => r.example === true))
    else check(`${type}: no record is marked "example"`, records.every((r) => r.example !== true))
    check(`${type}: records sorted by id`, records.every((r, i) => i === 0 || records[i - 1].id < r.id))
  }
}

hr('2. EACH INVALID FIXTURE FAILS FOR ITS REASON')
{
  const cases = [
    {
      name: 'missing-required-field',
      file: 'glossary/data/bad.json',
      id: 'no-definition',
      pointer: '/0',
      reason: /must have required property 'definition'/,
    },
    {
      name: 'missing-generation-field',
      file: 'ribbons/data/bad.json',
      id: 'no-how',
      pointer: '/0/generations/4',
      reason: /must have required property 'how'/,
    },
    {
      name: 'unknown-generation-key',
      file: 'milestones/data/bad.json',
      id: 'generation-ten',
      pointer: '/0/generations/10',
      reason: /generation key "10" is outside 1-9/,
    },
    {
      name: 'duplicate-id',
      file: 'ribbons/data/b.json',
      id: 'twice',
      pointer: '/0/id',
      reason: /duplicate id "twice" \(first in .*ribbons\/data\/a\.json at \/0\/id\)/,
    },
    {
      name: 'wrong-type',
      file: 'ribbons/data/bad.json',
      id: 'string-generation',
      pointer: '/0/introduced',
      reason: /must be integer/,
    },
  ]
  const onDisk = readdirSync(FIXTURES).sort()
  check('every fixture on disk has an expected reason', JSON.stringify(onDisk) === JSON.stringify(cases.map((c) => c.name).sort()), onDisk.join(', '))

  for (const c of cases) {
    const dir = join(FIXTURES, c.name)
    const { violations } = buildCurated({ dataRoot: dir })
    const file = `${dir.replace(/\\/g, '/')}/${c.file}`
    const hit = violations.find((v) => v.file === file && v.id === c.id && v.pointer === c.pointer && c.reason.test(v.message))
    check(`${c.name}: fails at ${c.file} id=${c.id} ${c.pointer}`, Boolean(hit), violations.map((v) => `${v.file} ${v.id} ${v.pointer} ${v.message}`).join('; '))
    check(`${c.name}: that is the only violation`, violations.length === 1, `${violations.length}`)
  }

  // Once through the CLI: exit 1, and the line names file, record id and pointer.
  const c = cases[1]
  let status = 0
  let stderr = ''
  try {
    execFileSync(process.execPath, ['scripts/build-curated.mjs', '--data', join(FIXTURES, c.name)], { stdio: 'pipe', encoding: 'utf8' })
  } catch (err) {
    status = err.status
    stderr = String(err.stderr)
  }
  check('CLI exits 1 on a violation', status === 1, `exit ${status}`)
  check('CLI names file, record id and JSON pointer', stderr.includes(`${c.file}  id=${c.id}  ${c.pointer}  `), stderr.trim().split('\n').pop())
}

hr('3. COMMITTED OUTPUTS MATCH A FRESH BUILD')
{
  for (const type of EXPECTED_TYPES) {
    const path = join(OUT_DIR, `${type}.json`)
    const committed = existsSync(path) ? readFileSync(path) : null
    const fresh = Buffer.from(real.outputs.get(type) ?? '', 'utf8')
    check(`${path} is byte-identical to a fresh build`, committed != null && committed.equals(fresh), committed ? `${committed.length} vs ${fresh.length} bytes` : 'missing; run npm run build:curated')
  }
  const extra = existsSync(OUT_DIR) ? readdirSync(OUT_DIR).filter((f) => !EXPECTED_TYPES.includes(f.replace(/\.json$/, ''))) : []
  check(`${OUT_DIR} holds no file without a type`, extra.length === 0, extra.join(', '))
}

hr('SUMMARY')
if (failures.length) {
  console.log(`${failures.length} FAILED:\n  - ${failures.join('\n  - ')}`)
  process.exit(1)
}
console.log('ALL CHECKS PASSED')
