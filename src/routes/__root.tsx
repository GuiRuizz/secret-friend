import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import { ToastProvider } from '../components/toast'
import { getSiteColorTheme } from '#/server/functions/settings'

import appCss from '../styles.css?url'

const THEME_INIT_SCRIPT = `(function(){try{var stored=window.localStorage.getItem('theme');var mode=(stored==='light'||stored==='dark'||stored==='auto')?stored:'auto';var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=mode==='auto'?(prefersDark?'dark':'light'):mode;var root=document.documentElement;root.classList.remove('light','dark');root.classList.add(resolved);if(mode==='auto'){root.removeAttribute('data-theme')}else{root.setAttribute('data-theme',mode)}root.style.colorScheme=resolved;}catch(e){}})();`

const COLOR_THEME_INIT_SCRIPT = `(function(){try{var t=window.__SITE_COLOR_THEME__;if(!t||t==='green'){document.documentElement.removeAttribute('data-color');return;}if(/^custom:#[0-9a-fA-F]{6}$/.test(t)){var hex=t.slice(7);var root=document.documentElement;root.removeAttribute('data-color');function h2r(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(function(c){return c+c}).join('');var n=parseInt(h,16);return{r:(n>>16)&255,g:(n>>8)&255,b:n&255};}
function cl(n){return Math.max(0,Math.min(255,Math.round(n)));}
function r2h(r,g,b){return '#'+[r,g,b].map(function(v){return cl(v).toString(16).padStart(2,'0');}).join('');}
function mix(a,b,t){var A=h2r(a),B=h2r(b);return r2h(A.r+(B.r-A.r)*t,A.g+(B.g-A.g)*t,A.b+(B.b-A.b)*t);}
function rgba(a,al){var c=h2r(a);return 'rgba('+c.r+','+c.g+','+c.b+','+al+')';}
var dark=(root.dataset.theme==='dark')||(root.dataset.theme!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);
if(dark){var lagoon=mix(hex,'#ffffff',0.28);var deep=mix(hex,'#ffffff',0.45);var palm=mix(hex,'#ffffff',0.35);root.style.setProperty('--lagoon',lagoon);root.style.setProperty('--lagoon-deep',deep);root.style.setProperty('--palm',palm);root.style.setProperty('--kicker',mix(hex,'#ffffff',0.72));root.style.setProperty('--bg-base',mix(hex,'#0a0f14',0.86));root.style.setProperty('--sand',mix(hex,'#101820',0.82));root.style.setProperty('--foam',mix(hex,'#141e28',0.8));root.style.setProperty('--hero-a',rgba(hex,0.18));root.style.setProperty('--hero-b',rgba(hex,0.12));root.style.setProperty('--accent-strong',deep);root.style.setProperty('--accent-soft',rgba(hex,0.14));root.style.setProperty('--chip-line',rgba(lagoon,0.24));root.style.setProperty('--line',rgba(lagoon,0.18));root.style.setProperty('--accent-ink',mix(hex,'#000000',0.78));}
else{var deep2=mix(hex,'#000000',0.22);var palm2=mix(hex,'#000000',0.35);root.style.setProperty('--lagoon',hex);root.style.setProperty('--lagoon-deep',deep2);root.style.setProperty('--palm',palm2);root.style.setProperty('--kicker',rgba(palm2,0.92));root.style.setProperty('--bg-base',mix(hex,'#f7fbff',0.86));root.style.setProperty('--sand',mix(hex,'#f8fcff',0.88));root.style.setProperty('--foam',mix(hex,'#fbfdff',0.92));root.style.setProperty('--hero-a',rgba(hex,0.32));root.style.setProperty('--hero-b',rgba(palm2,0.18));root.style.setProperty('--accent-strong',deep2);root.style.setProperty('--accent-soft',rgba(hex,0.14));root.style.setProperty('--chip-line',rgba(palm2,0.18));root.style.setProperty('--line',rgba(mix(hex,'#1a2a33',0.65),0.14));root.style.setProperty('--accent-ink','#ffffff');}
return;}
if(['ocean','violet','amber','rose'].indexOf(t)>=0){document.documentElement.setAttribute('data-color',t);}else{document.documentElement.removeAttribute('data-color');}
}catch(e){}})();`

export const Route = createRootRoute({
  loader: async () => {
    const colorTheme = await getSiteColorTheme().catch(() => 'green' as const)
    return { colorTheme }
  },
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Amigo Secreto - sorteio sem dor de cabeça',
      },
      {
        name: 'description',
        content:
          'Organize o amigo secreto da família: cadastre participantes, defina restrições e envie o resultado pelo WhatsApp.',
      },
      { name: 'theme-color', content: '#e7f3ec' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon-secret.png' },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  const { colorTheme } = Route.useLoaderData()
  const colorScript = `window.__SITE_COLOR_THEME__=${JSON.stringify(colorTheme)};${COLOR_THEME_INIT_SCRIPT}`

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: colorScript }} />
        <HeadContent />
      </head>
      <body className="font-sans antialiased [overflow-wrap:anywhere] selection:bg-[rgba(79,184,178,0.24)]">
        <ToastProvider>{children}</ToastProvider>
        <Scripts />
      </body>
    </html>
  )
}
