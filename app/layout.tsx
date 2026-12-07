import type { Metadata } from "next";
import "./globals.css";
import SupportChat from "./components/support-chat";
export const metadata: Metadata = {
  title: "BOI ACHIVER OTP Marketplace",
  description: "BOI ACHIVER OTP Marketplace — a responsible NGN marketplace for provider-authorized SMS verification services.",
  applicationName: "BOI ACHIVER OTP Marketplace",
  icons: { icon: "/icon.svg", shortcut: "/icon.svg", apple: "/icon.svg" },
  themeColor: "#071a12"
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<SupportChat /></body></html>;
}
