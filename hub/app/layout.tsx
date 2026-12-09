import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";
import "./auth.css";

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

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover" as const,
};

// 681–1279px: lay out at 1280px and zoom to fit (same desktop card layout).
// ≤680px: native mobile layout — no zoom (phones get a real stacked UI).
// ≥1923px: large displays — zoom up so text and cards grow with the screen
// (1.3× at 1923px → 1.8× at 2560px, capped beyond).
// Zoom uses clientWidth so the page fills the window once scaled.
const fitInit = `(function(){
var d=document.documentElement,cur=0;
function set(z){if(Math.abs(z-cur)>0.0005){cur=z;d.style.zoom=String(z);d.style.setProperty('--ft-zoom',String(z));}}
function clear(){if(cur||d.style.zoom){cur=0;d.style.zoom='';d.style.removeProperty('--ft-zoom');}}
function f(){var w=window.innerWidth;
if(w<=680){clear();d.removeAttribute('data-fit');d.removeAttribute('data-wide');d.setAttribute('data-mobile','');return;}
d.removeAttribute('data-mobile');
if(w<1280){d.removeAttribute('data-wide');set(d.clientWidth/1280);d.setAttribute('data-fit','');return;}
d.removeAttribute('data-fit');
if(w>=1923){var c=Math.min(d.clientWidth,2560);set(1.3+(c-1920)/640*0.5);d.setAttribute('data-wide','');return;}
d.removeAttribute('data-wide');clear();}
f();window.addEventListener('resize',f);document.addEventListener('DOMContentLoaded',f);window.addEventListener('load',f);if(window.ResizeObserver){new ResizeObserver(f).observe(d);}})();`;

const themeInit = `(function(){try{var t=localStorage.getItem('fintwin-theme');if(t==='dark'){document.documentElement.classList.add('dark');document.documentElement.style.colorScheme='dark';document.documentElement.dataset.theme='dark';}else{document.documentElement.classList.remove('dark');document.documentElement.style.colorScheme='light';document.documentElement.dataset.theme='light';}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${plusJakarta.variable} ${geistMono.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        <script dangerouslySetInnerHTML={{ __html: fitInit }} />
      </head>
      <body className="min-h-full bg-background font-sans text-foreground">
        {/* First tab stop: keyboard and screen-reader users jump past the navigation. */}
        <a href="#main-content" className="ft-skip-link">
          Skip to main content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
