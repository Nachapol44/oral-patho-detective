import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata = {
  title: "Oral Patho Detective",
  description:
    "Clinical Pathology Simulation — เก็บหลักฐาน วินิจฉัย และเรียนรู้พยาธิวิทยาช่องปาก",
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      {/* 🛠️ แก้จุดนี้: ใส่ className="m-0 p-0" เพื่อล้างขอบขาวเริ่มต้นของเบราว์เซอร์ทิ้งให้สิ้นซาก */}
      <body className="m-0 p-0 overflow-x-hidden">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}