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
  // main background = public/bg/main.webp (main-tall.webp on portrait screens), set as --opd-bg in globals.css.
  // The old Supabase image/background/main.png is left untouched (backup: opd-asset-backup/2026-12-08).
  return (
    <html lang="en">
      <body className="opd opd-app m-0 p-0 overflow-x-hidden">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
