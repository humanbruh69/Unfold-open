import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'UNFOLD — Learn and explore',
    short_name: 'UNFOLD',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: '#f3f1e8',
    theme_color: '#101012',
    icons: [192, 512].map((size) => ({
      src: '/mark?size=' + size,
      sizes: size + 'x' + size,
      type: 'image/png',
      purpose: 'any',
    })),
  }
}
