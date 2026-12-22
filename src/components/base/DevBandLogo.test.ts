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

  it('renders a custom image when src is set', () => {
    const wrapper = mount(DevBandLogo, {
      props: { src: '/api/service/branding/logo?v=1', name: 'Acme Ops', size: 32 },
    })
    expect(wrapper.find('svg').exists()).toBe(false)
    const img = wrapper.find('img')
    expect(img.attributes('src')).toBe('/api/service/branding/logo?v=1')
    expect(img.attributes('alt')).toBe('Acme Ops')
    expect(img.attributes('width')).toBe('32')
  })
})