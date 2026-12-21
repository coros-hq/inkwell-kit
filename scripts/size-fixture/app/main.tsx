import { createRoot } from 'react-dom/client'
import { InkwellKit } from 'inkwellkit'
import 'inkwellkit/style.css'

// The smallest consumer app. `#math` puts a formula in the document, which is the only thing that should load KaTeX.
const doc = location.hash === '#math' ? '# Hello\n\n$x^2$\n' : '# Hello'

createRoot(document.getElementById('root')!).render(<InkwellKit defaultValue={doc} />)
