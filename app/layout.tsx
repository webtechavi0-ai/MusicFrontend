import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TwinSoul — Find your own frequency",
  description:
    "Discover music, build your collection, and share a listening room with someone who gets it.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
