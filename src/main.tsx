import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { applyTheme } from '@/features/theme/theme'
import './styles/globals.css'

applyTheme()

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)
// Built pages are prerendered (scripts/prerender.ts): attach to the existing HTML. Rendered from scratch instead:
//  - `vite dev` (empty root),
//  - 404.html, which the host serves for any unknown URL (it is only a placeholder for crawlers),
//  - URLs with a query string (?q=…, ?mode=exam): the prerendered HTML is for the plain URL, so it would not match.
if (root.hasChildNodes() && root.dataset.render !== 'client' && !location.search) hydrateRoot(root, app)
else createRoot(root).render(app)
