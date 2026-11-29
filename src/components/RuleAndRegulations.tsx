/** Tournament Format & Rules shown on Register 1. */
import type { Lang } from "@/lib/i18n";

export default function RuleAndRegulations({ lang = "en" }: { lang?: Lang }) {
  if (lang === "th") return <RuleAndRegulationsTh />;
  return (
    <div className="legal legal-rich">
      <h3>Tournament Format &amp; Rules</h3>
      <ul>
        <li>
          The tournament will be played in a <strong>Round Robin</strong> format, with each match consisting of <strong>one 6-game set.</strong>
        </li>
        <li>If the score reaches <strong>5-5</strong>, a <strong>7-point tiebreak</strong> will determine the winner of the match.</li>
        <li>If <strong>Deuce is reached, Sudden Death (No-Ad Scoring)</strong> will apply. The next point decides the game, and the receiving player/team may choose the receiving side.</li>
        <li>In <strong>Mixed Doubles</strong>, male players must serve to and receive from male players, while female players must serve to and receive from female players.</li>
        <li>The player or team with the <strong>highest total points</strong> in each group will be declared the <strong>Champion</strong>, while the second-highest will be awarded <strong>Runner-up</strong>.</li>
        <li>All matches will be played with <strong>two new Babolat tennis balls.</strong></li>
        <li>Players must complete check-in <strong>at least 1 hour</strong> before their scheduled match.</li>
        <li>Any player arriving <strong>more than 15 minutes late</strong> will forfeit the match.</li>
        <li>Matches will be officiated by officials certified by the <strong>Lawn Tennis Association of Thailand (LTAT)</strong>.</li>
        <li><strong>All decisions made by the Tournament Organizer and Match Officials are final.</strong></li>
      </ul>

    </div>
  );
}

function RuleAndRegulationsTh() {
  return (
    <div className="legal legal-rich">
      <h3>รูปแบบการแข่งขันและกติกา</h3>
      <ul>
        <li>
          การแข่งขันใช้ระบบ <strong>Round Robin</strong> โดยแข่งขันภายในสาย แต่ละแมตช์แข่งขัน <strong>1 เซต 6 เกม</strong>
        </li>
        <li>
          หากเกมเสมอที่ <strong>5-5</strong> จะใช้ <strong>7-Point Tiebreak</strong> เพื่อหาผู้ชนะของแมตช์
        </li>
        <li>
          เมื่อเกิด <strong>Deuce (40-40)</strong> จะใช้ระบบ <strong>Sudden Death (No-Ad Scoring)</strong> โดยแต้มถัดไปตัดสินเกม
          และฝ่ายรับสามารถเลือกฝั่งรับเสิร์ฟได้
        </li>
        <li>
          สำหรับการแข่งขัน <strong>ประเภทคู่ผสม (Mixed Doubles)</strong> ผู้เล่นชายจะเสิร์ฟและรับเสิร์ฟกับผู้เล่นชาย
          ส่วนผู้เล่นหญิงจะเสิร์ฟและรับเสิร์ฟกับผู้เล่นหญิง
        </li>
        <li>
          ผู้เล่นหรือคู่แข่งขันที่มี<strong>คะแนนรวมสูงสุด</strong>ในสาย จะได้รับรางวัล<strong>ชนะเลิศ</strong>
          และผู้ที่มีคะแนนรวมเป็นอันดับสอง จะได้รับรางวัล<strong>รองชนะเลิศ</strong>
        </li>
        <li>
          การแข่งขันทุกแมตช์ใช้ลูก <strong>Babolat</strong> โดยใช้<strong>ลูกใหม่ 2 ลูกต่อแมตช์</strong>
        </li>
        <li>
          ผู้เข้าแข่งขันทุกคนต้องลงทะเบียนก่อนเวลาแข่งขัน <strong>ไม่น้อยกว่า 1 ชั่วโมง</strong>
        </li>
        <li>
          ผู้ที่มารายงานตัวช้ากว่าเวลาที่กำหนด <strong>เกิน 15 นาที</strong> จะถูกปรับแพ้ในแมตช์นั้น
        </li>
        <li>
          การแข่งขันอยู่ภายใต้การควบคุมของผู้ตัดสินที่ได้รับการรับรองจาก<strong>สมาคมกีฬาเทนนิสแห่งประเทศไทย</strong>
        </li>
        <li>
          <strong>คำตัดสินของผู้ตัดสินและผู้จัดการแข่งขันถือเป็นที่สิ้นสุด</strong>
        </li>
      </ul>
    </div>
  );
}
