import { Montserrat } from 'next/font/google';

/** Brand font (Company Profile). Applied to <body> in both the root and [locale] layouts. */
export const montserrat = Montserrat({ subsets: ['latin'], weight: ['400', '500', '600', '700'], display: 'swap', variable: '--font-montserrat' });
