// @vitest-environment jsdom
import { act, createRef } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { InkwellKit, type InkwellKitHandle } from '../src'
import { compareCells } from '../src/tableSpec'
import { tryAbbreviationReplace } from '../src/completion'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

afterEach(cleanup)
Range.prototype.getClientRects = () => [] as unknown as DOMRectList
Range.prototype.getBoundingClientRect = () => new DOMRect()

describe('lang prop', () => {
  it('is set on the root and on the editable element', () => {
    const { container } = render(<InkwellKit defaultValue="你好" lang="zh-Hans" />)
    expect(container.querySelector('.inkwellkit-root')?.getAttribute('lang')).toBe('zh-Hans')
    expect(container.querySelector('.cm-content')?.getAttribute('lang')).toBe('zh-Hans')
    expect(container.querySelector('.cm-content')?.getAttribute('aria-label')).toBe('Markdown editor')
  })

  it('adds nothing when it is not given, so the page language is inherited', () => {
    const { container } = render(<InkwellKit defaultValue="hello" />)
    expect(container.querySelector('.inkwellkit-root')?.hasAttribute('lang')).toBe(false)
    expect(container.querySelector('.cm-content')?.hasAttribute('lang')).toBe(false)
  })

  it('follows a change without recreating the editor', () => {
    const ref = createRef<InkwellKitHandle>()
    const { container, rerender } = render(<InkwellKit ref={ref} defaultValue="日本語" lang="zh-Hans" />)
    const view = ref.current!.view
    rerender(<InkwellKit ref={ref} defaultValue="日本語" lang="ja" />)
    expect(container.querySelector('.cm-content')?.getAttribute('lang')).toBe('ja')
    expect(container.querySelector('.inkwellkit-root')?.getAttribute('lang')).toBe('ja')
    expect(ref.current!.view).toBe(view)
    rerender(<InkwellKit ref={ref} defaultValue="日本語" />)
    expect(container.querySelector('.cm-content')?.hasAttribute('lang')).toBe(false)
  })
})

describe('font stacks', () => {
  const css = readFileSync(resolve(process.cwd(), 'src/styles.css'), 'utf8')

  it('has a stack for each language, and Latin families stay first', () => {
    for (const [selector, font] of [[':lang(zh)', 'PingFang SC'], [':lang(zh-Hant)', 'PingFang TC'], [':lang(ja)', 'Hiragino Sans']]) {
      const block = css.slice(css.indexOf(selector)).match(/--ink-font-cjk:([^;]+);/)![1]
      expect(block, selector).toContain(font)
    }
    const main = css.match(/--ink-font: ([^;]+);/)![1]
    expect(main.indexOf('ui-sans-serif')).toBeLessThan(main.indexOf('--ink-font-cjk'))
  })
})

describe('sorting text columns', () => {
  const col = { id: 'n', name: 'n', type: 'text' as const }
  const sort = (values: string[], locale?: string) => [...values].sort((a, b) => compareCells(col, a, b, 1, locale))

  it('orders Chinese by pinyin when the language is zh', () => {
    expect(sort(['王', '李', '张', '陈', '赵', '刘'], 'zh-Hans')).toEqual(['陈', '李', '刘', '王', '张', '赵'])
  })

  it('orders Traditional Chinese by strokes for zh-Hant', () => {
    expect(sort(['陈', '王', '赵'], 'zh-Hant')).toEqual(['王', '陈', '赵'])
  })

  it('orders kana in gojūon order for ja', () => {
    expect(sort(['ん', 'い', 'あ', 'カ'], 'ja')).toEqual(['あ', 'い', 'カ', 'ん'])
  })

  it('leaves English order alone whatever the language', () => {
    const words = ['b10', 'B2', 'a', 'C', 'b1', 'alice 10', 'alice 9', 'Zed']
    const plain = sort(words)
    expect(plain).toEqual(['a', 'alice 9', 'alice 10', 'b1', 'B2', 'b10', 'C', 'Zed'])
    for (const locale of ['en', 'zh-Hans', 'zh-Hant', 'ja']) expect(sort(words, locale), locale).toEqual(plain)
  })

  it('ignores a language tag the runtime rejects', () => {
    expect(sort(['b', 'a'], 'not a tag!!')).toEqual(['a', 'b'])
  })
})

describe('abbreviations', () => {
  function editor(abbreviations: Record<string, string>, doc: string) {
    const ref = createRef<InkwellKitHandle>()
    render(<InkwellKit ref={ref} defaultValue={doc} abbreviations={abbreviations} mode="source" />)
    const view = ref.current!.view!
    act(() => view.dispatch({ selection: { anchor: doc.length } }))
    return { view, text: () => ref.current!.getValue() }
  }

  it('expands a Chinese key as soon as it is typed', () => {
    const { view, text } = editor({ 今天: '2026-12-21' }, '日期 :今')
    act(() => { tryAbbreviationReplace(view, '天') })
    expect(text()).toBe('日期 2026-12-21')
  })

  it('still expands English keys', () => {
    const { view, text } = editor({ sig: 'Best regards' }, ':si')
    act(() => { tryAbbreviationReplace(view, 'g') })
    expect(text()).toBe('Best regards')
  })
})

describe('locale packs (drafts)', () => {
  it('only use label keys that exist, and are marked for native review', async () => {
    const { DEFAULT_LABELS } = await import('../src/labels')
    for (const [name, pack, flag] of [
      ['zh', (await import('../src/locales/zh')).zh, (await import('../src/locales/zh')).NEEDS_NATIVE_REVIEW],
      ['ja', (await import('../src/locales/ja')).ja, (await import('../src/locales/ja')).NEEDS_NATIVE_REVIEW],
    ] as const) {
      expect(flag, name).toBe(true)
      for (const key of Object.keys(pack)) expect(key in DEFAULT_LABELS || key === 'slash', `${name}.${key}`).toBe(true)
      // Nothing left in English by accident (the only shared words are acronyms and Markdown).
      for (const [key, value] of Object.entries(pack)) {
        if (typeof value === 'string' && /^[\x20-\x7e]+$/.test(value)) expect(['URL'], `${name}.${key} = ${value}`).toContain(value)
      }
    }
  })

  it('translate every label', async () => {
    const { DEFAULT_LABELS } = await import('../src/labels')
    const { zh } = await import('../src/locales/zh')
    const { ja } = await import('../src/locales/ja')
    for (const key of Object.keys(DEFAULT_LABELS)) {
      expect(key in zh, `zh.${key}`).toBe(true)
      expect(key in ja, `ja.${key}`).toBe(true)
    }
  })
})
