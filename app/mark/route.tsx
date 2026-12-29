import { ImageResponse } from 'next/og'
export function GET(request: Request) {
  const size = new URL(request.url).searchParams.get('size') === '192' ? 192 : 512
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: '#101012',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 36 36">
        <path fill="#ff5726" d="M1 6l10-5v28L1 34zM13 6l10-5v28l-10 5zM25 6l10-5v28l-10 5z" />
      </svg>
    </div>,
    { width: size, height: size }
  )
}
