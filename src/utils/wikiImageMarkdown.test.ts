import { describe, expect, it } from 'vitest'
import {
  parseDimension,
  parseDimensionFromElement,
  renderWikiImageMarkdown,
} from './wikiImageMarkdown'

describe('parseDimension', () => {
  it('accepts positive numbers and px strings', () => {
    expect(parseDimension(320)).toBe(320)
    expect(parseDimension('180px')).toBe(180)
    expect(parseDimension('48.6')).toBe(49)
  })

  it('rejects empty and non-positive values', () => {
    expect(parseDimension(null)).toBeNull()
    expect(parseDimension('')).toBeNull()
    expect(parseDimension(0)).toBeNull()
    expect(parseDimension('auto')).toBeNull()
  })
})

describe('parseDimensionFromElement', () => {
  it('reads width from attribute or inline style', () => {
    const el = document.createElement('img')
    el.setAttribute('width', '240')
    expect(parseDimensionFromElement(el, 'width')).toBe(240)

    const styled = document.createElement('img')
    styled.style.height = '90px'
    expect(parseDimensionFromElement(styled, 'height')).toBe(90)
  })
})

describe('renderWikiImageMarkdown', () => {
  it('uses markdown image syntax when unsized', () => {
    expect(renderWikiImageMarkdown({ src: 'https://cdn.example/a.png', alt: 'pic' })).toBe(
      '![pic](https://cdn.example/a.png)',
    )
  })

  it('emits HTML img with width and height so size survives reload', () => {
    expect(
      renderWikiImageMarkdown({
        src: 'https://cdn.example/a.png',
        alt: 'pic',
        width: 320,
        height: 180,
      }),
    ).toBe('<img src="https://cdn.example/a.png" alt="pic" width="320" height="180">')
  })
})
