import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EnLoop · English practice",
  description: "Build an English practice routine around the resources you love.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
