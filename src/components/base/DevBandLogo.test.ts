import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import DevBandLogo from './DevBandLogo.vue'

describe('DevBandLogo', () => {
  it('renders accessible svg with default size', () => {
    const wrapper = mount(DevBandLogo)
    const svg = wrapper.find('svg')
    expect(svg.attributes('aria-label')).toBe('DevBand')
    expect(svg.attributes('width')).toBe('28')
    expect(svg.attributes('height')).toBe('28')
  })

  it('applies custom size prop', () => {
    const wrapper = mount(DevBandLogo, { props: { size: 48 } })
    const svg = wrapper.find('svg')
    expect(svg.attributes('width')).toBe('48')
    expect(svg.attributes('height')).toBe('48')
  })
})