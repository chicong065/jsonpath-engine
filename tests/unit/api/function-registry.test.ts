import { afterEach, describe, expect, it } from 'vitest'

import { listFunctions, lookupFunction, registerFunction, unregisterFunction } from '@/api/function-registry'
import { JsonPathFunctionError } from '@/errors/jsonpath-errors'
import { LogicalTrue, Nothing } from '@/functions/function-type-system'
import type { JsonPathFunctionExtension } from '@/functions/standard-functions'

// Track custom functions registered in each test so we can clean up
const registeredInTest: string[] = []

afterEach(() => {
  for (const name of registeredInTest) {
    unregisterFunction(name)
  }
  registeredInTest.length = 0
})

function registerCustom(name: string, extension: JsonPathFunctionExtension): void {
  registerFunction(name, extension)
  registeredInTest.push(name)
}

const validExtension = {
  argTypes: ['ValueType'],
  resultType: 'ValueType',
  evaluate(_arg) {
    return Nothing
  },
} satisfies JsonPathFunctionExtension

describe('pre-seeded standard functions', () => {
  it('all five standard names are pre-registered', () => {
    const names = listFunctions()
    expect(names).toContain('length')
    expect(names).toContain('count')
    expect(names).toContain('value')
    expect(names).toContain('match')
    expect(names).toContain('search')
  })

  it('lookupFunction returns the length extension', () => {
    const ext = lookupFunction('length')
    expect(ext).toBeDefined()
    expect(ext?.argTypes).toEqual(['ValueType'])
    expect(ext?.resultType).toBe('ValueType')
  })

  it('lookupFunction returns undefined for an unknown name', () => {
    expect(lookupFunction('nonexistent')).toBeUndefined()
  })
})

describe('registerFunction', () => {
  it('registers a valid custom function and allows lookup', () => {
    registerCustom('my_custom', validExtension)
    expect(lookupFunction('my_custom')).toBe(validExtension)
  })

  it('registered custom function appears in listFunctions', () => {
    registerCustom('my_custom2', validExtension)
    expect(listFunctions()).toContain('my_custom2')
  })

  it('throws invalid-function-name for names starting with uppercase', () => {
    expect(() => registerFunction('MyFn', validExtension)).toThrow(JsonPathFunctionError)
    try {
      registerFunction('MyFn', validExtension)
    } catch (caught) {
      if (caught instanceof JsonPathFunctionError) {
        expect(caught.code).toBe('invalid-function-name')
      }
    }
  })

  it('throws invalid-function-name for names with spaces', () => {
    expect(() => registerFunction('my fn', validExtension)).toThrow(JsonPathFunctionError)
    try {
      registerFunction('my fn', validExtension)
    } catch (caught) {
      if (caught instanceof JsonPathFunctionError) {
        expect(caught.code).toBe('invalid-function-name')
      }
    }
  })

  it('throws invalid-function-name for empty name', () => {
    expect(() => registerFunction('', validExtension)).toThrow(JsonPathFunctionError)
  })

  it('throws reserved-function-name when trying to register a standard name', () => {
    expect(() => registerFunction('length', validExtension)).toThrow(JsonPathFunctionError)
    try {
      registerFunction('length', validExtension)
    } catch (caught) {
      if (caught instanceof JsonPathFunctionError) {
        expect(caught.code).toBe('reserved-function-name')
      }
    }
  })

  it('throws reserved-function-name for all five standard names', () => {
    for (const name of ['count', 'value', 'match', 'search']) {
      expect(() => registerFunction(name, validExtension)).toThrow(JsonPathFunctionError)
    }
  })

  it('throws already-registered when a custom name is registered twice', () => {
    registerCustom('double_reg', validExtension)
    expect(() => registerFunction('double_reg', validExtension)).toThrow(JsonPathFunctionError)
    try {
      registerFunction('double_reg', validExtension)
    } catch (caught) {
      if (caught instanceof JsonPathFunctionError) {
        expect(caught.code).toBe('already-registered')
      }
    }
  })

  it('throws invalid-extension-shape when argTypes is not an array', () => {
    const bad = {
      argTypes: 'ValueType',
      resultType: 'ValueType',
      evaluate: () => Nothing,
    } as unknown as JsonPathFunctionExtension
    expect(() => registerFunction('badshape1', bad)).toThrow(JsonPathFunctionError)
    try {
      registerFunction('badshape1', bad)
    } catch (caught) {
      if (caught instanceof JsonPathFunctionError) {
        expect(caught.code).toBe('invalid-extension-shape')
      }
    }
  })

  it('throws invalid-extension-shape when argTypes contains an invalid type string', () => {
    const bad = {
      argTypes: ['unknown'],
      resultType: 'ValueType',
      evaluate: () => Nothing,
    } as unknown as JsonPathFunctionExtension
    expect(() => registerFunction('badshape2', bad)).toThrow(JsonPathFunctionError)
    try {
      registerFunction('badshape2', bad)
    } catch (caught) {
      if (caught instanceof JsonPathFunctionError) {
        expect(caught.code).toBe('invalid-extension-shape')
      }
    }
  })

  it('throws invalid-extension-shape when resultType is invalid', () => {
    const bad = {
      argTypes: ['ValueType'],
      resultType: 'SomethingElse',
      evaluate: () => Nothing,
    } as unknown as JsonPathFunctionExtension
    expect(() => registerFunction('badshape3', bad)).toThrow(JsonPathFunctionError)
    try {
      registerFunction('badshape3', bad)
    } catch (caught) {
      if (caught instanceof JsonPathFunctionError) {
        expect(caught.code).toBe('invalid-extension-shape')
      }
    }
  })

  it('throws invalid-extension-shape when evaluate is not a function', () => {
    const bad = {
      argTypes: ['ValueType'],
      resultType: 'ValueType',
      evaluate: 'notafunction',
    } as unknown as JsonPathFunctionExtension
    expect(() => registerFunction('badshape4', bad)).toThrow(JsonPathFunctionError)
    try {
      registerFunction('badshape4', bad)
    } catch (caught) {
      if (caught instanceof JsonPathFunctionError) {
        expect(caught.code).toBe('invalid-extension-shape')
      }
    }
  })

  it('accepts functions with LogicalType argType and resultType', () => {
    const logicalExt = {
      argTypes: ['LogicalType', 'LogicalType'],
      resultType: 'LogicalType',
      evaluate() {
        return LogicalTrue
      },
    } satisfies JsonPathFunctionExtension
    registerCustom('logical_fn', logicalExt)
    expect(lookupFunction('logical_fn')).toBe(logicalExt)
  })

  it('accepts functions with NodesType argType', () => {
    const nodesExt = {
      argTypes: ['NodesType'],
      resultType: 'ValueType',
      evaluate() {
        return 0
      },
    } satisfies JsonPathFunctionExtension
    registerCustom('nodes_fn', nodesExt)
    expect(lookupFunction('nodes_fn')).toBe(nodesExt)
  })
})

describe('unregisterFunction', () => {
  it('returns true when removing a registered custom function', () => {
    registerFunction('to_remove', validExtension)
    expect(unregisterFunction('to_remove')).toBe(true)
    expect(lookupFunction('to_remove')).toBeUndefined()
  })

  it('returns false for unknown function name', () => {
    expect(unregisterFunction('never_existed')).toBe(false)
  })

  it('returns false and does not remove a standard function', () => {
    expect(unregisterFunction('length')).toBe(false)
    expect(lookupFunction('length')).toBeDefined()
  })

  it('returns false for all standard names', () => {
    for (const name of ['count', 'value', 'match', 'search']) {
      expect(unregisterFunction(name)).toBe(false)
    }
  })
})

describe('listFunctions', () => {
  it('includes all five standard names', () => {
    const names = listFunctions()
    expect(names).toContain('length')
    expect(names).toContain('count')
    expect(names).toContain('value')
    expect(names).toContain('match')
    expect(names).toContain('search')
  })

  it('includes a newly registered custom function', () => {
    registerCustom('listed_fn', validExtension)
    expect(listFunctions()).toContain('listed_fn')
  })

  it('does not include a function that was unregistered', () => {
    registerFunction('temp_fn', validExtension)
    unregisterFunction('temp_fn')
    expect(listFunctions()).not.toContain('temp_fn')
  })
})
