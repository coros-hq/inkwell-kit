import { describe, expect, it } from 'vitest'
import { DEFAULT_LABELS } from '../src/labels'
import * as ja from '../src/locales/ja'
import * as ur from '../src/locales/ur'
import * as zh from '../src/locales/zh'

const packs = Object.entries({ zh, ja, ur })

describe('locale packs (drafts)', () => {
  it.each(packs)('%s only uses label keys that exist, and is marked for native review', (name, module) => {
    expect(module.NEEDS_NATIVE_REVIEW).toBe(true)
    for (const key of Object.keys(module.default)) expect(key in DEFAULT_LABELS || key === 'slash', `${name}.${key}`).toBe(true)
    // Nothing left in English by accident (the only shared words are acronyms and Markdown).
    for (const [key, value] of Object.entries(module.default)) {
      if (typeof value === 'string' && /^[\x20-\x7e]+$/.test(value)) expect(['URL'], `${name}.${key} = ${value}`).toContain(value)
    }
  })

  it.each(packs)('%s translates every label', (name, module) => {
    for (const key of Object.keys(DEFAULT_LABELS)) expect(key in module.default, `${name}.${key}`).toBe(true)
    expect(Object.keys(module.default.dtTypes!)).toEqual(Object.keys(DEFAULT_LABELS.dtTypes))
    expect(module.default.dtCreateOption).toContain('{name}')
  })

  it('covers the same slash menu entries in each', () => {
    for (const [name, module] of packs) expect(Object.keys(module.default.slash!), name).toEqual(Object.keys(ja.ja.slash!))
  })
})
