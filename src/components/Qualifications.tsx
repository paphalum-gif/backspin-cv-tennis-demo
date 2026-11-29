/** Eligibility & Tournament Regulations shown on Register 1. */
import type { Lang } from "@/lib/i18n";

export default function Qualifications({ lang = "en" }: { lang?: Lang }) {
  if (lang === "th") return <QualificationsTh />;
  return (
    <div className="legal legal-rich">
      <h3>Eligibility &amp; Tournament Regulations</h3>
      <p>
        The Backspin Tournament is open exclusively to amateur tennis players. All applicants are responsible for ensuring they meet
        the eligibility requirements before registering.
      </p>

      <h4>Entry Eligibility</h4>
      <ul>
        <li>Players who have previously won a Backspin Tournament title may not compete again in the same category and division.</li>
        <li>
          Singles and Doubles are treated as separate events. A Singles champion may enter the Doubles event at the same division,
          provided they have never won the Doubles title in that division.
        </li>
      </ul>

      <h4>Applicant Requirements</h4>
      <p>Applicants must meet all of the following criteria:</p>
      <ul>
        <li>
          Must not have represented their <strong>country, region, province, university, or educational institution</strong> in official tennis
          competitions.
        </li>
        <li>Must not be, or have previously been, a tennis coach, regardless of coaching certification or license status.</li>
        <li>
          Must not be a professional tennis player or hold an official ranking recognized by the <strong>Lawn Tennis Association of Thailand
          (LTAT).</strong>
        </li>
        <li>Players with junior tournament experience must not have competed in the <strong>Under-16 division or above.</strong></li>
        <li>
          Participants under <strong>18 years of age</strong> must have parental or guardian consent and remain under their supervision throughout the
          tournament.
        </li>
      </ul>

      <h4>General Rules</h4>
      <p>
        The Organizer reserves the right to verify player eligibility, determine tournament draws, adjust the competition format when
        necessary, and interpret or enforce all tournament rules. The Organizer&apos;s decision shall be final.
      </p>

      <h4>Important Notice</h4>
      <p>
        Any applicant found to be ineligible may have their registration cancelled at any time. If an eligibility violation is
        discovered during the tournament, the player will be immediately disqualified, and <strong>no registration fee will be refunded under</strong> any circumstances.
      </p>
    </div>
  );
}

function QualificationsTh() {
  return (
    <div className="legal legal-rich">
      <h3>เงื่อนไขการรับสมัคร คุณสมบัติผู้สมัครและข้อกำหนดการแข่งขัน</h3>
      <p>
        การแข่งขัน <strong>Backspin Tournament</strong> จัดขึ้นสำหรับนักเทนนิสสมัครเล่นเท่านั้น
        ผู้สมัครทุกท่านควรตรวจสอบคุณสมบัติของตนเองก่อนสมัคร โดยมีรายละเอียดดังนี้
      </p>

      <h4>สิทธิ์ในการสมัครแข่งขัน</h4>
      <ul>
        <li>
          ผู้ที่เคยคว้าแชมป์ในรายการ Backspin Tournament จะไม่สามารถสมัครแข่งขันใน <strong>ประเภทและระดับเดิม</strong>{" "}
          ที่เคยได้รับตำแหน่งแชมป์ไป
        </li>
        <li>
          การแข่งขัน <strong>ประเภทเดี่ยว (Singles)</strong> และ <strong>ประเภทคู่ (Doubles)</strong> ถือเป็นการแข่งขันคนละประเภท
          ดังนั้นผู้ที่เคยเป็นแชมป์ประเภทเดี่ยว จึงสามารถสมัครประเภทคู่ในระดับเดียวกันได้ หากไม่เคยได้รับตำแหน่งแชมป์ประเภทคู่มาก่อน
        </li>
      </ul>

      <h4>คุณสมบัติของผู้สมัคร</h4>
      <p>ผู้สมัครจะต้องมีคุณสมบัติดังต่อไปนี้</p>
      <ul>
        <li>
          ไม่เคยเป็นนักกีฬาเทนนิส<strong>ทีมชาติ ระดับภูมิภาค ระดับจังหวัด หรือเป็นตัวแทนมหาวิทยาลัยหรือสถาบันการศึกษา</strong>
          ในการแข่งขันอย่างเป็นทางการ
        </li>
        <li>ไม่เคยประกอบอาชีพหรือปฏิบัติหน้าที่เป็นผู้ฝึกสอนกีฬาเทนนิส ไม่ว่าจะมีหรือไม่มีใบอนุญาตผู้ฝึกสอน</li>
        <li>
          ไม่เป็นนักกีฬาเทนนิสอาชีพและไม่มีอันดับการแข่งขัน (Ranking) ของ<strong>สมาคมกีฬาเทนนิสแห่งประเทศไทย</strong>
        </li>
        <li>
          ผู้ที่เคยแข่งขันในประเภทเยาวชน ต้องไม่เคยลงแข่งขันในรุ่นอายุ <strong>16 ปีขึ้นไป</strong>
        </li>
        <li>
          ผู้สมัครที่มีอายุต่ำกว่า <strong>18 ปีบริบูรณ์</strong> ต้องได้รับความยินยอมจากผู้ปกครอง
          และอยู่ภายใต้การดูแลของผู้ปกครองตลอดการแข่งขัน
        </li>
      </ul>

      <h4>ข้อกำหนดเพิ่มเติม</h4>
      <p>
        ผู้จัดการแข่งขันขอสงวนสิทธิ์ในการตรวจสอบคุณสมบัติผู้สมัคร การจัดสาย การกำหนดรูปแบบการแข่งขัน
        รวมถึงการพิจารณาและตีความกฎระเบียบต่าง ๆ โดยคำตัดสินของผู้จัดถือเป็นที่สิ้นสุด
      </p>

      <h4>หมายเหตุ</h4>
      <p>
        หากตรวจสอบพบว่าผู้สมัครมีคุณสมบัติไม่เป็นไปตามข้อกำหนด ผู้จัดการแข่งขันมีสิทธิ์ยกเลิกการสมัครหรือเพิกถอนสิทธิ์การแข่งขันได้ทันที
        หากตรวจพบภายหลังเริ่มการแข่งขัน ผู้เข้าแข่งขันจะถูกตัดสิทธิ์ทันที และ<strong>จะไม่มีการคืนค่าสมัครในทุกกรณี</strong>
      </p>
    </div>
  );
}
