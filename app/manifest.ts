import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Challan Jaanch · चालान जाँच',
    short_name: 'Challan Jaanch',
    description: 'Compare Indian traffic notices and check messages for signs of a scam.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#124ccd',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
