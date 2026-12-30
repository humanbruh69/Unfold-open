import '@fontsource-variable/geist'
import '@fontsource/archivo-black/latin-400.css'
import '@fontsource/space-grotesk/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import '@fontsource/silkscreen/latin-400.css'
import './style.css'
import './interactive.css'
import './desk.css'
import './motion.css'
import './studio.css'
import './passport.css'
import './signal.css'
import './understand.css'
import './feedback.css'
import './slope.css'
import './print.css'
import { Shell } from '@/components/Shell'
export const metadata = {
  icons: { apple: '/mark?size=192' },
  title: 'UNFOLD. — More folds in your brain.',
  description:
    'No cheap dopamine hits. Bring a paper, build a lab and defend what you learned in five rounds of cross-questioning with your own Gemini key.',
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  )
}
