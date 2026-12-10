import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://setu-swarm.local';
  const routes = [
    '',
    '/dashboard',
    '/weather',
    '/fleet',
    '/inventory',
    '/routes',
    '/orders',
    '/agents',
    '/audit',
    '/about',
    '/login',
  ];
  return routes.map((route) => ({
    url: `${base}${route}`,
    lastModified: new Date('2026-07-15T06:00:00.000Z'),
  }));
}
