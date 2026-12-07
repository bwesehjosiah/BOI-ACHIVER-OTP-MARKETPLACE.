import type { Metadata } from "next";
import "./globals.css";
import SupportChat from "./components/support-chat";
export const metadata: Metadata = {
  title: "BOI ACHIVER OTP Marketplace",
  description: "A responsible NGN marketplace for provider-authorized SMS verification services."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}<SupportChat /></body></html>;
}
