import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata = {
  title: "Oral Patho Detective",
  description:
    "Clinical Pathology Simulation — examine evidence, diagnose, and master oral pathology.",
};

// render at the device's native width on iPad / tablets (no zoomed-out desktop layout)
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }) {
  // main background = public/bg/main.webp: storage image/background/main.png with the test-tube rack
  // painted out, 80 KB instead of 1.9 MB and served from the Vercel CDN (no Supabase egress).
  // Set as a CSS custom property on <html> (inherits everywhere; no <head> text node → no hydration mismatch)
  const mainBg = "/bg/main.webp";
  return (
    <html lang="en" style={mainBg ? { "--opd-bg": `url("${mainBg}")` } : undefined}>
      <body className="opd opd-app m-0 p-0 overflow-x-hidden">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
