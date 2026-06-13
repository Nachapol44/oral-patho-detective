import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata = {
  title: "Oral Patho Detective",
  description:
    "Clinical Pathology Simulation — examine evidence, diagnose, and master oral pathology.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="opd opd-app m-0 p-0 overflow-x-hidden">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
