import { cookies } from "next/headers";

export type Lang = "en" | "th";

export async function getLang(): Promise<Lang> {
  return (await cookies()).get("lang")?.value === "th" ? "th" : "en";
}

const SHELL = {
  en: {
    signedIn: "Player signed in",
    tournaments: "Tournaments",
    applications: "My Applications",
    history: "Tournament History",
    profile: "My Profile",
    signOut: "Sign out",
  },
  th: {
    signedIn: "ผู้เล่นเข้าสู่ระบบแล้ว",
    tournaments: "ทัวร์นาเมนต์",
    applications: "ใบสมัครของฉัน",
    history: "ประวัติการแข่งขัน",
    profile: "โปรไฟล์ของฉัน",
    signOut: "ออกจากระบบ",
  },
} as const;

export const shellText = (lang: Lang) => SHELL[lang];
