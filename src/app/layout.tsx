import React, { Suspense } from "react";
import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { MotionConfig } from "framer-motion";
import "./globals.css";
import { MonodotProvider } from "@/context/monodot-context";
import { CommandPalette } from "@/components/command-palette";
import { HelpFeedbackModal } from "@/components/help-feedback-modal";
import { OnboardingFlow } from "@/components/onboarding-flow";
import { SupportCoffeeModal } from "@/components/support-coffee-modal";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Monodot — Your Daily Codeforces Practice Partner",
  description:
    "Know exactly what to solve on Codeforces today. Mood-calibrated daily practice, step-by-step hints, contest review, and curated study guides.",
};

const SIDEBAR_INIT_SCRIPT = `(function(){try{document.documentElement.style.setProperty('--monodot-sidebar-w','60px');document.documentElement.setAttribute('data-sidebar-collapsed','1');}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <head>
        <meta name="color-scheme" content="dark" />
        <script dangerouslySetInnerHTML={{ __html: SIDEBAR_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#050507] text-[#fafafa] antialiased selection:bg-white/20 selection:text-white">
        <MotionConfig reducedMotion="user">
          <MonodotProvider>
            {children}
            <Suspense fallback={null}>
              <CommandPalette />
              <HelpFeedbackModal />
              <SupportCoffeeModal />
              <OnboardingFlow />
            </Suspense>
          </MonodotProvider>
        </MotionConfig>
      </body>
    </html>
  );
}
