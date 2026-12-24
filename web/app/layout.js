import { IBM_Plex_Sans } from 'next/font/google';
import './globals.css';

const font = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600'] });

export const metadata = {
  title: 'Delhi power demand vs temperature',
  description: 'Random Forest model of Delhi hourly electricity demand. Enter conditions, see predicted MW.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className={font.className}>{children}</body>
    </html>
  );
}
