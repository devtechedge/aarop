import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const description =
  "Live, interactive walk-through of an autonomous multi-agent reasoning loop (Perceive, Plan, Act, Observe, Reflect, Adapt) with bounded autonomy and replayable traces.";

export const metadata: Metadata = {
  title: "AAROP - Agentic Loop Live Demo",
  description,
  metadataBase: new URL("https://aarop.vercel.app"),
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "AAROP - Agentic Loop Live Demo",
    description,
    url: "https://aarop.vercel.app",
    siteName: "AAROP",
    type: "website",
    images: [{ url: "/og.png", width: 1280, height: 640, alt: "AAROP agentic loop demo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "AAROP - Agentic Loop Live Demo",
    description,
    images: ["/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7fe" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0f1d" },
  ],
};

// Set the theme before first paint to avoid a flash of the wrong theme.
const noFlashScript = `
(function() {
  try {
    var stored = localStorage.getItem('aarop-theme');
    var system = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    var theme = stored === 'light' || stored === 'dark' ? stored : system;
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.style.colorScheme = theme;
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: noFlashScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
