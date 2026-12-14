import type { Metadata } from "next";
import { MoviesProvider } from "@/lib/movies";
import { LibraryProvider } from "@/lib/store";
import "./globals.css";
import "@/styles/fonts.css";

export const metadata: Metadata = {
  title: "CineTogether",
  description: "Общая кинобиблиотека для двоих: вишлист, оценки и выбор фильма на вечер.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" data-theme="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body className="font-sans antialiased">
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('cinetogether.theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}})()",
          }}
        />
        <LibraryProvider>
          <MoviesProvider>{children}</MoviesProvider>
        </LibraryProvider>
      </body>
    </html>
  );
}
