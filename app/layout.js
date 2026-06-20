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
  // main background = image/background/main.png from Supabase storage (public bucket)
  // set as a CSS custom property on <html> (inherits everywhere; no <head> text node → no hydration mismatch)
  const sbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const mainBg = sbUrl ? `${sbUrl}/storage/v1/object/public/image/background/main.png` : null;
  return (
    <html lang="en" style={mainBg ? { "--opd-bg": `url("${mainBg}")` } : undefined}>
      <body className="opd opd-app m-0 p-0 overflow-x-hidden">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
