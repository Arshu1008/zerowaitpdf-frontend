// Generates public/sitemap.xml and public/robots.txt from the central registry (src/tools.ts).
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
const { TOOLS, SITE } = await import('../src/tools.ts')
const pub = join(dirname(fileURLToPath(import.meta.url)), '..', 'public')
const today = new Date().toISOString().slice(0, 10)
const urls = [['/', '1.0'], ...TOOLS.map((t) => [`/tools/${t.slug}`, '0.8'])]
writeFileSync(join(pub, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, p]) => `  <url><loc>${SITE}${u}</loc><lastmod>${today}</lastmod><priority>${p}</priority></url>`).join('\n')}\n</urlset>\n`)
writeFileSync(join(pub, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`)
console.log(`sitemap: ${urls.length} urls`)
