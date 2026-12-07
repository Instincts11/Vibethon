import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FinTwin AI",
  description: "Your AI financial twin for a smarter financial life.",
};

// Below 1280px (desktop windows, tablets and phones): lay the page out at 1280px
// and zoom it down to the screen, so every size matches the 1280px+ layout.
// The zoom uses clientWidth (window minus scrollbar) so the page is exactly
// 1280px wide once zoomed; innerWidth would leave it ~15px too narrow. It is
// recomputed after load and whenever the width changes (e.g. the scrollbar
// appearing), via a ResizeObserver; tiny changes are ignored to avoid loops.
const fitInit = `(function(){var d=document.documentElement,cur=0;function f(){var w=window.innerWidth;if(w<1280){var z=d.clientWidth/1280;if(Math.abs(z-cur)>0.0005){cur=z;d.style.zoom=String(z);d.style.setProperty('--ft-zoom',String(z));}d.setAttribute('data-fit','');}else if(cur){cur=0;d.style.zoom='';d.style.removeProperty('--ft-zoom');d.removeAttribute('data-fit');}}f();window.addEventListener('resize',f);document.addEventListener('DOMContentLoaded',f);window.addEventListener('load',f);if(window.ResizeObserver){new ResizeObserver(f).observe(d);}})();`;

const themeInit = `(function(){try{var t=localStorage.getItem('fintwin-theme');if(t==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';document.documentElement.dataset.theme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';document.documentElement.dataset.theme='light';}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${plusJakarta.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <script dangerouslySetInnerHTML={{ __html: fitInit }} />
      </head>
      <body className="min-h-full bg-background font-sans text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
