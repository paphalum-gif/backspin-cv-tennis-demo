"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const EN_TH: Record<string, string> = {
  "Tournaments": "ทัวร์นาเมนต์",
  "My Applications": "ใบสมัครของฉัน",
  "Profile": "โปรไฟล์",
  "Sign out": "ออกจากระบบ",
  "Player signed in": "เข้าสู่ระบบแล้ว",
  "Open Tournaments": "ทัวร์นาเมนต์ที่เปิดรับสมัคร",
  "No tournaments available": "ยังไม่มีทัวร์นาเมนต์",
  "There is no open tournament available for registration right now.": "ขณะนี้ยังไม่มีทัวร์นาเมนต์ที่เปิดรับสมัคร",
  "Registration closes": "ปิดรับสมัคร",
  "Registration not open": "ยังไม่เปิดรับสมัคร",
  "TOURNAMENT": "ทัวร์นาเมนต์",
  "TOURNAMENTS": "ทัวร์นาเมนต์",
  "Rules": "กติกา",
  "Registration": "การสมัคร",
  "Payment deadline": "กำหนดชำระเงิน",
  "Format": "รูปแบบการแข่งขัน",
  "Round Robin · 1 set / 6 games": "Round Robin · 1 เซต / 6 เกม",
  "AVAILABLE CATEGORIES": "ประเภทที่เปิดรับสมัคร",
  "Choose what you want to play": "เลือกประเภทที่ต้องการลงแข่งขัน",
  "Register one category at a time. After submitting, return here to register for another category.": "สมัครทีละประเภทการแข่งขัน หลังจากส่งใบสมัครแล้ว สามารถกลับมาสมัครประเภทอื่นได้",
  "SINGLES": "เดี่ยว",
  "DOUBLES": "คู่",
  "MIXED DOUBLES": "คู่ผสม",
  "Men's Singles": "ชายเดี่ยว",
  "Women's Singles": "หญิงเดี่ยว",
  "Men's Doubles": "ชายคู่",
  "Women's Doubles": "หญิงคู่",
  "Mixed Doubles": "คู่ผสม",
  "Level": "ระดับ",
  "players": "คน",
  "pairs": "คู่",
  "Currently full": "เต็มแล้ว",
  "OPEN": "เปิดรับสมัคร",
  "FULL": "เต็ม",
  "Register": "สมัคร",
  "Join Waiting List": "เข้ารอคิว",
  "View Application": "ดูใบสมัคร",
  "Capacity is shown as registered players for Singles and registered pairs for Doubles. A category can fill while you are completing your registration; capacity is checked again when you submit.": "จำนวนที่แสดงคือผู้สมัครสำหรับประเภทเดี่ยว และจำนวนคู่สำหรับประเภทคู่ ประเภทการแข่งขันอาจเต็มระหว่างที่คุณกรอกข้อมูล ระบบจะตรวจสอบจำนวนรับอีกครั้งเมื่อส่งใบสมัคร",
  "TOURNAMENT DETAIL": "รายละเอียดทัวร์นาเมนต์",
  "Competition": "การแข่งขัน",
  "Important": "สำคัญ",
  "Check-in at least 1 hour before match.": "ต้องรายงานตัวก่อนแข่งขันอย่างน้อย 1 ชั่วโมง",
  "15-minute late arrival = forfeit.": "มาสายเกิน 15 นาที ปรับแพ้ในแมตช์นั้น",
  "Organizer / umpire decision is final.": "คำตัดสินของผู้จัดการแข่งขัน / ผู้ตัดสินถือเป็นที่สิ้นสุด",
  "Categories & Fees": "ประเภทการแข่งขันและค่าสมัคร",
  "View Available Categories": "ดูประเภทที่เปิดรับสมัคร",
  "Registration notes": "หมายเหตุการสมัคร",
  "Registration Details": "รายละเอียดการสมัคร",
  "Your Backspin Profile details will be used for this tournament registration.": "ระบบจะใช้ข้อมูลจาก Backspin Profile ของคุณสำหรับการสมัครทัวร์นาเมนต์นี้",
  "Preferred Competition Date": "วันที่ต้องการลงแข่งขัน",
  "Preference is not guaranteed.": "วันที่ที่เลือกไม่สามารถรับประกันได้",
  "Applicant Qualifications": "คุณสมบัติผู้สมัคร",
  "Rules & Regulations": "กฎระเบียบการแข่งขัน",
  "I have read and understood the applicant qualifications.": "ฉันได้อ่านและเข้าใจคุณสมบัติผู้สมัครแล้ว",
  "I have read and understood the tournament rules.": "ฉันได้อ่านและเข้าใจกติกาการแข่งขันแล้ว",
  "Doubles Partner": "คู่แข่งขันประเภทคู่",
  "Partner": "คู่แข่งขัน",
  "Partner name": "ชื่อคู่แข่งขัน",
  "Partner phone": "โทรศัพท์คู่แข่งขัน",
  "Partner email": "อีเมลคู่แข่งขัน",
  "Manual partner": "คู่แข่งขันแบบกรอกเอง",
  "Continue": "ดำเนินการต่อ",
  "Back": "ย้อนกลับ",
  "Eligibility": "คุณสมบัติ",
  "Yes": "ใช่",
  "No": "ไม่ใช่",
  "External Tournament History": "ประวัติการแข่งขันภายนอก",
  "No external tournament history added.": "ยังไม่มีประวัติการแข่งขันภายนอก",
  "If you have no previous tournament records, you can continue.": "หากไม่มีประวัติการแข่งขันก่อนหน้านี้ สามารถดำเนินการต่อได้",
  "Add Tournament History": "เพิ่มประวัติการแข่งขัน",
  "Add Another Tournament": "เพิ่มรายการแข่งขันอีกครั้ง",
  "Tournament Name": "ชื่อทัวร์นาเมนต์",
  "Year": "ปี",
  "Category / Level": "ประเภท / ระดับ",
  "Result": "ผลการแข่งขัน",
  "Champion": "แชมป์",
  "Runner-up": "รองชนะเลิศ",
  "Semi-finalist": "เข้ารอบรองชนะเลิศ",
  "Quarter-finalist": "เข้ารอบก่อนรองชนะเลิศ",
  "Other": "อื่น ๆ",
  "Skill Assessment": "ประเมินทักษะ",
  "Choose the description that best matches your current playing level.": "เลือกคำอธิบายที่ตรงกับระดับการเล่นปัจจุบันของคุณมากที่สุด",
  "Rally": "Rally",
  "Serve": "Serve",
  "Net": "Net",
  "Match Experience": "ประสบการณ์แข่งขัน",
  "Unforced Errors": "ข้อผิดพลาดที่ไม่ได้เกิดจากคู่แข่ง",
  "Review Application": "ตรวจสอบใบสมัคร",
  "FINAL REVIEW": "ตรวจสอบขั้นสุดท้าย",
  "Review before submitting": "ตรวจสอบก่อนส่ง",
  "Submitted applications cannot be edited.": "ใบสมัครที่ส่งแล้วไม่สามารถแก้ไขได้",
  "Selected Categories": "ประเภทที่เลือก",
  "Player Profile Snapshot": "ข้อมูลโปรไฟล์ผู้เล่น ณ วันที่สมัคร",
  "Eligibility": "คุณสมบัติ",
  "All required eligibility questions answered. Engine will calculate RED / YELLOW after submission.": "ตอบคำถามคุณสมบัติครบแล้ว ระบบจะคำนวณสถานะ RED / YELLOW หลังส่งใบสมัคร",
  "External History": "ประวัติการแข่งขันภายนอก",
  "No external tournament history provided.": "ไม่ได้ระบุประวัติการแข่งขันภายนอก",
  "Final Consent & Confirmation": "ความยินยอมและการยืนยันข้อมูลขั้นสุดท้าย",
  "Please confirm your registration information and final consent before submitting.": "กรุณาตรวจสอบข้อมูลการสมัครและยืนยันความยินยอมก่อนส่งใบสมัคร",
  "Personal Data Protection Notice *": "ประกาศการคุ้มครองข้อมูลส่วนบุคคล *",
  "Photo & Video Consent *": "ความยินยอมในการถ่ายภาพและวิดีโอ *",
  "Marketing Consent (optional)": "ความยินยอมด้านการตลาด (ไม่บังคับ)",
  "Marketing Consent *": "ความยินยอมด้านการตลาด *",
  "Registration Confirmation *": "การยืนยันข้อมูลการสมัคร *",
  "Submit Registration": "ส่งใบสมัคร",
  "APPLICATION SUBMITTED": "ส่งใบสมัครเรียบร้อยแล้ว",
  "Your applications are in.": "ส่งใบสมัครของคุณเรียบร้อยแล้ว",
  "View My Applications": "ดูใบสมัครของฉัน",
  "MY APPLICATIONS": "ใบสมัครของฉัน",
  "Each category is tracked independently.": "แต่ละประเภทการแข่งขันจะมีสถานะการสมัครแยกกัน",
  "No applications yet": "ยังไม่มีใบสมัคร",
  "Payment Required": "ต้องชำระเงิน",
  "Pay Now": "ชำระเงิน",
  "Waiting List": "Waiting List",
  "View Waiting List": "ดูสถานะ Waiting List",
  "Waiting-list applicants do not require payment.": "ผู้สมัครที่อยู่ Waiting List ยังไม่ต้องชำระเงิน",
  "Queue position is not displayed.": "ระบบจะไม่แสดงลำดับคิว",
  "PAYMENT REQUIRED": "ต้องชำระเงิน",
  "Pay for this category only.": "ชำระเงินสำหรับประเภทนี้เท่านั้น",
  "Tournament Payment QR": "QR สำหรับชำระเงินทัวร์นาเมนต์",
  "Tournament payment account": "บัญชีรับชำระเงินทัวร์นาเมนต์",
  "Upload Payment Slip": "อัปโหลดสลิปการชำระเงิน",
  "Payment Slip *": "สลิปการชำระเงิน *",
  "Admin will review your player details, eligibility, history, category and payment slip together.": "แอดมินจะตรวจสอบข้อมูลผู้เล่น คุณสมบัติ ประวัติ ประเภทการแข่งขัน และสลิปพร้อมกัน",
  "Submit Payment Slip": "ส่งสลิปการชำระเงิน",
  "PAYMENT SUBMITTED": "ส่งหลักฐานการชำระเงินแล้ว",
  "Payment slip submitted": "ส่งหลักฐานการชำระเงินแล้ว",
  "Payment is ready for verification": "หลักฐานการชำระเงินพร้อมตรวจสอบ",
  "Admin review": "แอดมินกำลังตรวจสอบ",
  "Admin will review your application and payment": "แอดมินจะตรวจสอบใบสมัครและการชำระเงิน",
  "Confirmed": "ยืนยันแล้ว",
  "You’ll be notified after approval": "ระบบจะแจ้งให้คุณทราบหลังได้รับการอนุมัติ",
  "CONFIRMED": "ยืนยันแล้ว",
  "You're in.": "คุณได้รับการยืนยันสิทธิ์แล้ว",
  "Your registration is complete.": "การสมัครของคุณเสร็จสมบูรณ์",
  "Payment verified and application confirmed by Admin.": "แอดมินตรวจสอบการชำระเงินและยืนยันการสมัครแล้ว",
  "Details": "รายละเอียด",
  "Payment": "การชำระเงิน",
  "Preferred date": "วันที่ต้องการ",
  "Submitted": "ส่งเมื่อ",
  "TOURNAMENT HISTORY": "ประวัติการแข่งขัน",
  "My Tournament History": "ประวัติการแข่งขันของฉัน",
  "Backspin applications and external tournament results.": "ใบสมัคร Backspin และผลการแข่งขันภายนอก",
  "Backspin Tournaments": "ทัวร์นาเมนต์ Backspin",
  "External Tournaments": "การแข่งขันภายนอก",
  "No Backspin tournaments yet.": "ยังไม่มีประวัติการแข่งขัน Backspin",
  "Profile changes do not change already-submitted tournament applications.": "การแก้ไขโปรไฟล์จะไม่เปลี่ยนแปลงใบสมัครที่ส่งไปแล้ว",
  "Personal Details": "ข้อมูลส่วนตัว",
  "Name–Surname *": "ชื่อ–นามสกุล *",
  "Nickname": "ชื่อเล่น",
  "Phone *": "โทรศัพท์ *",
  "Email *": "อีเมล *",
  "Date of Birth *": "วันเกิด *",
  "Gender *": "เพศ *",
  "Female": "หญิง",
  "Male": "ชาย",
  "Prefer not to say": "ไม่ระบุ",
  "Occupation": "อาชีพ",
  "LINE ID": "LINE ID",
  "Instagram ID": "Instagram ID",
  "Regular Tennis Court": "สนามเทนนิสที่เล่นเป็นประจำ",
  "Tennis Experience": "ประสบการณ์เล่นเทนนิส",
  "< 1 year": "น้อยกว่า 1 ปี",
  "1–3 years": "1–3 ปี",
  "3–5 years": "3–5 ปี",
  "> 5 years": "มากกว่า 5 ปี",
  "Medical Condition(s)": "โรคประจำตัว / ข้อมูลสุขภาพ",
  "Emergency Contact Name": "ชื่อผู้ติดต่อฉุกเฉิน",
  "Emergency Contact No.": "เบอร์ผู้ติดต่อฉุกเฉิน",
  "Profile Photo *": "รูปโปรไฟล์ *",
  "Profile Photo": "รูปโปรไฟล์",
  "This photo is used as your tournament photo.": "รูปนี้จะใช้เป็นรูปประจำตัวในการแข่งขัน",
  "Continue to Skill Profile": "ไปยังโปรไฟล์ทักษะ",
  "Your Skill Profile": "โปรไฟล์ทักษะของคุณ",
  "Save Profile & View Tournaments": "บันทึกโปรไฟล์และดูทัวร์นาเมนต์",
  "Create your Backspin Profile": "สร้างโปรไฟล์ Backspin",
  "Complete your player details once. Your profile will be reused for future tournaments.": "กรอกข้อมูลผู้เล่นให้ครบเพียงครั้งเดียว โปรไฟล์นี้จะถูกใช้ซ้ำสำหรับการแข่งขันในอนาคต",
  "LINE account connected. Your profile is separate from each tournament registration.": "เชื่อมต่อบัญชี LINE แล้ว โปรไฟล์ของคุณจะแยกจากใบสมัครของแต่ละทัวร์นาเมนต์",
  "Sign in with LINE": "เข้าสู่ระบบด้วย LINE",
  "Use your LINE account to access Backspin Player.": "ใช้บัญชี LINE เพื่อเข้าใช้งาน Backspin Player",
  "Continue with LINE": "ดำเนินการต่อด้วย LINE",
  "By continuing, you agree to Backspin's terms and privacy policy.": "เมื่อดำเนินการต่อ ถือว่าคุณยอมรับข้อกำหนดและนโยบายความเป็นส่วนตัวของ Backspin",
  "Please upload a profile photo before continuing.": "กรุณาอัปโหลดรูปโปรไฟล์ก่อนดำเนินการต่อ",
  "Saving…": "กำลังบันทึก…",
  "Could not save your profile.": "ไม่สามารถบันทึกโปรไฟล์ได้",
  "Please wait…": "กรุณารอสักครู่…",
  "Submitted snapshot": "ข้อมูล ณ วันที่สมัคร",
  "Back to My Applications": "กลับไปที่ใบสมัครของฉัน",
  "SET UP YOUR PROFILE · 1/2": "ตั้งค่าโปรไฟล์ · 1/2",
  "SET UP YOUR PROFILE · 2/2": "ตั้งค่าโปรไฟล์ · 2/2",
  "SELECTED CATEGORY": "ประเภทที่เลือก",
  "Registration is not open right now.": "ขณะนี้ยังไม่เปิดรับสมัคร",
  "No categories yet.": "ยังไม่มีประเภทการแข่งขัน",
  "This category is full. Your application will join the waiting list.": "ประเภทนี้เต็มแล้ว ใบสมัครของคุณจะเข้าสู่ Waiting List",
  "LINE account connected as": "เชื่อมต่อบัญชี LINE ในชื่อ",
  "Your LINE ID is prefilled.": "ระบบกรอก LINE ID ให้แล้ว",
  "This session is not connected to LINE. Please sign in from the Player Login page with LINE to prefill your LINE identity.": "เซสชันนี้ยังไม่ได้เชื่อมต่อ LINE กรุณาเข้าสู่ระบบด้วย LINE จากหน้า Player Login เพื่อดึงข้อมูล LINE มาเติมให้อัตโนมัติ",
  "Set your current playing profile once. Tournament registration will use this information.": "ตั้งค่าโปรไฟล์การเล่นของคุณครั้งเดียว ระบบจะใช้ข้อมูลนี้ในการสมัครทัวร์นาเมนต์",
  "Photo on file. Choose a new one to replace it.": "มีรูปโปรไฟล์อยู่แล้ว เลือกรูปใหม่เพื่อเปลี่ยนรูป",
  "Photo on file.": "มีรูปโปรไฟล์อยู่แล้ว",
  "Could not save your skill profile.": "ไม่สามารถบันทึกโปรไฟล์ทักษะได้",
  "Registration is closed": "ปิดรับสมัครแล้ว",
  "Payment Under Review": "กำลังตรวจสอบการชำระเงิน",
  "Payment Required": "ต้องชำระเงิน",
  "Rejected": "ไม่ผ่าน",
  "Submitted": "ส่งแล้ว",
};

function translateText(source: string, lang: "en" | "th") {
  if (lang === "en") return source;
  let out = source;
  Object.keys(EN_TH)
    .sort((a, b) => b.length - a.length)
    .forEach((key) => {
      if (out.includes(key)) out = out.split(key).join(EN_TH[key]);
    });
  out = out.replace(/^(\d+) spots remaining$/, "เหลือ $1 ที่");
  out = out.replace(/^(\d+) pairs remaining$/, "เหลือ $1 คู่");
  out = out.replace(/^(\d+) \/ (\d+) players$/, "$1 / $2 คน");
  out = out.replace(/^(\d+) \/ (\d+) pairs$/, "$1 / $2 คู่");
  return out;
}

const originalText = new WeakMap<Text, string>();
const placeholderSource = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>();

function getInitialLanguage(): "en" | "th" {
  if (typeof document === "undefined") return "en";
  const cookie = document.cookie.match(/(?:^|; )backspin-lang=(en|th)/)?.[1];
  if (cookie === "th" || cookie === "en") return cookie;
  try {
    const stored = localStorage.getItem("backspin-lang");
    return stored === "th" ? "th" : "en";
  } catch {
    return "en";
  }
}

export default function LanguageSwitcher() {
  const router = useRouter();
  const [, setLang] = useState<"en" | "th">("en");
  const currentLangRef = useRef<"en" | "th">("en");

  function apply(langValue: "en" | "th") {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);

    nodes.forEach((node) => {
      const parent = node.parentElement;
      if (!node.nodeValue?.trim() || parent?.closest("script,style,noscript,[data-no-translate]")) return;
      const source = originalText.get(node) ?? node.nodeValue;
      originalText.set(node, source);
      node.nodeValue = translateText(source, langValue);
    });

    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input[placeholder],textarea[placeholder]").forEach((el) => {
      const source = placeholderSource.get(el) ?? el.placeholder;
      placeholderSource.set(el, source);
      el.placeholder = translateText(source, langValue);
    });

    document.documentElement.lang = langValue;
    document.querySelectorAll<HTMLElement>("[data-lang-option]").forEach((el) => {
      const active = el.dataset.langOption === langValue;
      el.classList.toggle("active", active);
      el.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  useEffect(() => {
    const initial = getInitialLanguage();
    setLang(initial);
    currentLangRef.current = initial;
    document.cookie = `backspin-lang=${initial}; path=/; max-age=31536000; samesite=lax`;
    apply(initial);

    const observer = new MutationObserver(() => apply(currentLangRef.current));
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setLanguage(next: "en" | "th") {
    setLang(next);
    currentLangRef.current = next;
    try { localStorage.setItem("backspin-lang", next); } catch {}
    document.cookie = `backspin-lang=${next}; path=/; max-age=31536000; samesite=lax`;
    apply(next);
    router.refresh();
  }

  return (
    <div className="language-switcher" role="group" aria-label="Language">
      <button type="button" data-lang-option="th" className="lang-option" onClick={() => setLanguage("th")}>TH</button>
      <button type="button" data-lang-option="en" className="lang-option" onClick={() => setLanguage("en")}>EN</button>
    </div>
  );
}
