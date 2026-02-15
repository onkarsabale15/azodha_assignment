import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { TracingProvider } from "@/components/TracingProvider";

export const metadata: Metadata = {
  title: "Task Manager",
  description: "Manage your tasks and projects efficiently",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <TracingProvider>
          <AuthProvider>
            {children}
          </AuthProvider>
        </TracingProvider>
      </body>
    </html>
  );
}
