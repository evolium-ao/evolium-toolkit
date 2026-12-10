/*
 * API pública de @evolium-kit/toolkit/seo
 *
 * SEO por página: título, meta tags, Open Graph/Twitter, canónico e JSON-LD,
 * a partir do `seo.config.json` do projecto. Não depende de mais nenhum entry
 * point da toolkit. O sitemap.xml e o robots.txt são do CLI `evo-seo`.
 */

export * from './lib/seo.model';
export * from './lib/seo-resolve';
export * from './lib/evo-seo';
export * from './lib/provide-evo-seo';
export * from './lib/not-found';
