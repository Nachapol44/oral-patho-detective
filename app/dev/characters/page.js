import { notFound } from "next/navigation";
import CharacterLab from "./CharacterLab";

// Dev-only preview for the 3D characters. Returns 404 in production builds.
export const metadata = { title: "Character lab" };

export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <CharacterLab />;
}
