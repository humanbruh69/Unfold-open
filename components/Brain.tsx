'use client'
import { useRef, useEffect } from 'react'
import { Regions } from './Regions'
import { useApp } from '@/lib/store'
const cache = new Map<string, ImageData>()
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
export function dither(
  image: ImageData,
  method: 'bayer' | 'floyd',
  contrast: number,
  strength: number
) {
  const { data, width: w, height: h } = image
  const pixels = new Float32Array(w * h)
  for (let i = 0; i < pixels.length; i++) pixels[i] = (data[i * 4] - 128) * contrast + 128
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        old = pixels[i],
        v = old > (method === 'bayer' ? (bayer[(y % 4) * 4 + (x % 4)] + 0.5) * 16 : 127) ? 255 : 0
      if (method === 'floyd') {
        const e = (old - v) / 16
        if (x < w - 1) pixels[i + 1] += 7 * e
        if (y < h - 1) {
          if (x) pixels[i + w - 1] += 3 * e
          pixels[i + w] += 5 * e
          if (x < w - 1) pixels[i + w + 1] += e
        }
      }
      data[i * 4 + 3] = 255 - (v * strength + data[i * 4] * (1 - strength))
    }
  return image
}
export function DitherImage({
  src,
  alt,
  method = 'bayer',
  density = 1.9,
  contrast = 1.15,
  strength = 1,
  foreground = 'var(--ink)',
  background = 'transparent',
  interactive = false,
}: {
  src: string
  alt: string
  method?: 'bayer' | 'floyd'
  density?: number
  contrast?: number
  strength?: number
  foreground?: string
  background?: string
  interactive?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!,
      img = new Image()
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    function paint() {
      if (!ctx || !img.naturalWidth || !el.clientWidth) return
      const w = (canvas.width = Math.min(2000, Math.ceil((el.clientWidth * density) / 24) * 24)),
        h = (canvas.height = Math.round((w * img.naturalHeight) / img.naturalWidth))
      const id = [src, w, method, strength, contrast].join(':')
      let result = cache.get(id)
      if (!result) {
        ctx.drawImage(img, 0, 0, w, h)
        result = dither(ctx.getImageData(0, 0, w, h), method, contrast, strength)
        if (cache.size >= 4) cache.delete(cache.keys().next().value!)
        cache.set(id, result)
      }
      ctx.putImageData(result, 0, 0)
      el.style.setProperty('--mask', 'url(' + canvas.toDataURL() + ')')
      el.classList.add('painted')
    }
    let timer: ReturnType<typeof setTimeout>
    const obs = new ResizeObserver(() => {
      clearTimeout(timer)
      timer = setTimeout(paint, 150)
    })
    img.onload = paint
    img.src = src
    obs.observe(el)
    return () => {
      obs.disconnect()
      img.onload = null
      clearTimeout(timer)
    }
  }, [src, method, density, contrast, strength])
  return (
    <div
      className="dither"
      ref={ref}
      style={{ background }}
      onPointerMove={(e) => {
        if (interactive && !matchMedia('(prefers-reduced-motion: reduce)').matches)
          e.currentTarget.style.transform =
            'translateY(' + (e.nativeEvent.offsetY / e.currentTarget.clientHeight - 0.5) * 4 + 'px)'
      }}
      onPointerLeave={(e) => (e.currentTarget.style.transform = '')}
    >
      <img alt={alt} src={src} />
      <div style={{ background: foreground }} />
    </div>
  )
}
export function BrainFigure() {
  const { intensity, motion } = useApp((s) => s.p)
  return (
    <figure className="figure">
      <DitherImage
        src="/brain.png"
        alt="Stippled lateral view of a human brain"
        strength={intensity / 100}
        interactive={!motion}
      />
      <svg viewBox="0 0 600 420" fill="none" className="orbit" aria-hidden>
        <g stroke="currentColor" strokeWidth="1.2">
          {[
            [14, 16],
            [586, 16],
            [14, 404],
            [586, 404],
          ].map(([x, y]) => (
            <path key={x + y * 600} d={`M${x - 6} ${y}h12m-6 -6v12`} />
          ))}
        </g>
        <g transform="rotate(-22 300 210)" stroke="var(--accent)" strokeWidth="2">
          <path d="M83 146 C-60 157 -60 292 300 292 C670 292 695 148 496 145" />
          <circle className="orbitPoint" fill="var(--accent)" cx="0" cy="0" r="9" />
        </g>
      </svg>
      <Regions />
    </figure>
  )
}
