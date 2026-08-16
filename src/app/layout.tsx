import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Blog REST API",
  description:
    "Full-featured RESTful Blog API with JWT auth, CRUD, pagination, tags and comments. Built with Next.js, PostgreSQL and Drizzle ORM.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
