import type { Metadata } from "next";

import { AuthProvider } from "@/auth/auth-context";
import "./globals.css";

export const metadata: Metadata = {
  title: "MC Platform",
  description: "Web interface for the Minecraft platform.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        {/* Set the theme class before paint so there is no light/dark flash. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(!t){t=window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}if(t==='dark'){document.documentElement.classList.add('dark');}}catch(e){}})();`,
          }}
        />
        {/* AuthProvider runs the silent refresh on app start and owns the
            in-memory auth state for the whole tree. */}
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
