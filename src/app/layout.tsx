import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ActAKT — Social Practice Gym",
  description:
    "Practice high-stakes real-life conversations with AI characters powered by a behavioral game-theory engine.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
