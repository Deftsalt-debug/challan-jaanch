import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Challan Jaanch · चालान जाँच',
    short_name: 'Challan Jaanch',
    description: 'Compare Indian traffic notices and check messages for signs of a scam.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f8f7f1',
    theme_color: '#006655',
    icons: [{ src: '/favicon.png', sizes: '128x128', type: 'image/png' }],
  };
}
