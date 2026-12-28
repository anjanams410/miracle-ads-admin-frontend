import type { Metadata } from "next";
import { Noto_Sans } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const notoSans = Noto_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Miracle Ads · Admin Console",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={notoSans.variable}>
      <body className="antialiased selection:bg-brand-soft selection:text-ink">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
