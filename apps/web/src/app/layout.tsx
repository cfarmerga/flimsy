import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Flimsy",
  description: "Compound registration and container inventory",
};

const RootLayout = ({ children }: LayoutProps<"/">) => (
  <html lang="en">
    <body>{children}</body>
  </html>
);

export default RootLayout;
