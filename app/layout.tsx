import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/public-sans';
import '@fontsource-variable/newsreader';
import '@fontsource-variable/noto-sans-devanagari';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://challan-jaanch.deftsalt.chatgpt.site'),
  title: 'Challan Jaanch · Compare traffic notices and check messages',
  description:
    'Compare Indian eChallan records, check messages for warning signs and follow up on pending payments.',
  applicationName: 'Challan Jaanch',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/favicon.png', type: 'image/png', sizes: '128x128' }],
    shortcut: '/favicon.png',
  },
  robots: { index: true, follow: true },
  openGraph: {
    type: 'website',
    title: 'Challan Jaanch · Compare traffic notices and check messages',
    description: 'Evidence checks and local scam protection for Indian eChallans.',
    images: [
      {
        url: '/og-release.png',
        width: 1200,
        height: 630,
        alt: 'Compare records and check messages with Challan Jaanch',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Challan Jaanch · Compare traffic notices and check messages',
    description: 'Evidence checks and local scam protection for Indian eChallans.',
    images: ['/og-release.png'],
  },
};

const themeScript = `try{var t=localStorage.getItem('challan-jaanch:theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f8f7f1' },
    { media: '(prefers-color-scheme: dark)', color: '#101d1c' },
  ],
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Applies a stored theme before first paint so a dark-theme visitor never sees a light flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content · मुख्य सामग्री पर जाएँ
        </a>
        {children}
      </body>
    </html>
  );
}
