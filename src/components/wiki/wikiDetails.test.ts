import { describe, expect, it } from 'vitest'
import { ensureDetailsContentWrapper } from './wikiDetails'

describe('ensureDetailsContentWrapper', () => {
  it('wraps native details children after summary', () => {
    const details = document.createElement('details')
    details.innerHTML = '<summary>Hidden</summary><p>one</p><table><tr><td>cell</td></tr></table>'

    ensureDetailsContentWrapper(details)

    const wrap = details.querySelector(':scope > [data-type="detailsContent"]')
    expect(wrap).toBeTruthy()
    expect(wrap?.querySelector('p')?.textContent).toBe('one')
    expect(wrap?.querySelector('td')?.textContent).toBe('cell')
    expect(details.querySelector('summary')?.textContent).toBe('Hidden')
  })

  it('is idempotent when the wrapper already exists', () => {
    const details = document.createElement('details')
    details.innerHTML = '<summary>T</summary><div data-type="detailsContent"><p>x</p></div>'
    ensureDetailsContentWrapper(details)
    ensureDetailsContentWrapper(details)
    expect(details.querySelectorAll('[data-type="detailsContent"]')).toHaveLength(1)
  })
})
