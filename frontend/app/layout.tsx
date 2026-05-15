import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'RecRoot – AI Recruitment Platform',
  description: 'RecRoot: AI-powered end-to-end recruitment and talent management platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
