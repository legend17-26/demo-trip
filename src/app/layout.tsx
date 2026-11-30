import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "TripPlanner 2.0 - Plan Your Dream Vacation",
  description: "AI-Powered Global Travel Intelligence Platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="/css/style.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
