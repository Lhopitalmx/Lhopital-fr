import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/_next/', '/admin/', '/carrito', '/checkout'],
    },
    sitemap: 'https://www.lhopital-fr.mx/sitemap.xml',
  };
}