// tests/compliance/run-compliance-suite.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { query as runQuery } from '@/index'
import type { JsonValue } from '@/index'

type CtsCase = {
  readonly name: string
  readonly selector: string
  readonly document?: JsonValue
  readonly result?: readonly JsonValue[]
  readonly results?: readonly (readonly JsonValue[])[]
  readonly invalid_selector?: boolean
  readonly tags?: readonly string[]
}

type CtsFile = {
  readonly tests: readonly CtsCase[]
}

const fixturePath = resolve(__dirname, 'fixtures/cts.json')
const cts = JSON.parse(readFileSync(fixturePath, 'utf8')) as CtsFile

describe('RFC 9535 compliance test suite', () => {
  for (const caseSpec of cts.tests) {
    it(caseSpec.name, () => {
      if (caseSpec.invalid_selector) {
        expect(() => runQuery((caseSpec.document ?? null) as JsonValue, caseSpec.selector)).toThrow()
        return
      }
      const actual = runQuery((caseSpec.document ?? null) as JsonValue, caseSpec.selector)
      const acceptable = caseSpec.results ?? [caseSpec.result ?? []]
      const matches = acceptable.some((candidate) => JSON.stringify(candidate) === JSON.stringify(actual))
      expect(
        matches,
        `case "${caseSpec.name}" expected one of ${JSON.stringify(acceptable)} but got ${JSON.stringify(actual)}`
      ).toBe(true)
    })
  }
})
