import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "KEAMANAN JARINGAN 25 | Portal Kemjar & Pentest Lab",
  description:
    "Portal Akademik & Simulasi Penetration Testing Keamanan Jaringan 25",
};

/**
 * Root application layout configuring typography and global dark theme styling.
 *
 * @param props - Layout properties.
 * @param props.children - Nested route elements to render.
 * @returns Root HTML document structure.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="id"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#0A0A0B] text-[#E4E4E7]">
        {children}
      </body>
    </html>
  );
}
