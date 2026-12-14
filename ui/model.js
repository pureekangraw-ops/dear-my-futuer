(() => {
const PROJECT_TYPES = Object.freeze({
  web_app: Object.freeze({
    id: 'web_app',
    label: 'เว็บแอป / ซอฟต์แวร์ (SaaS)',
    short: 'เว็บแอป / SaaS',
    category: 'software',
    icon: 'rocket',
    tagline: 'แอปพลิเคชัน เว็บระบบ หรือเครื่องมือที่มีฐานข้อมูล เวอร์ชัน และการดูแลระยะยาว',
    trackingField: 'environment',
    trackingLabel: 'ลิงก์เว็บ / Repository (ถ้ามี)',
    trackingPlaceholder: 'เช่น https://app.example.com หรือชื่อ repo',
    briefTemplate:
      'ปัญหาหลักที่แก้:\nกลุ่มผู้ใช้เป้าหมาย:\nCore Flow (เข้าแอป → ทำอะไร → ได้ผลลัพธ์อะไร):\nขอบเขต MVP รอบแรก (และสิ่งที่จะยังไม่ทำ):\nตัวชี้วัดความสำเร็จ:',
    features: [
      { title: 'Core Workflow หลักที่ผู้ใช้กดใช้งานจบได้จริง', priority: 'must', note: 'โฟกัสเส้นทางหลักให้ลื่นก่อนแตกฟีเจอร์รอง' },
      { title: 'ระบบบันทึกข้อมูลและสำรอง/กู้คืนปลอดภัย', priority: 'must', note: 'ข้อมูลไม่หายเมื่อรีเฟรชหรืออัปเดตเวอร์ชัน' },
      { title: 'หน้าตั้งค่าและจัดการรายการ (เพิ่ม/แก้/ลบ)', priority: 'should', note: 'ควบคุมข้อมูลหลักได้เองครบทุกจุด' },
      { title: 'ช่องทางเชื่อมต่อหรือส่งออกบริบทให้ AI', priority: 'should', note: 'ให้ AI อ่านสถานะงานและช่วยต่อยอดได้ทันที' },
    ],
    systems: [
      { name: 'Frontend UI', role: 'หน้าจอและประสบการณ์ผู้ใช้', note: 'โหลดไว รองรับคอมและมือถือ' },
      { name: 'Backend / API', role: 'ตรรกะและตรวจความถูกต้องข้อมูล', note: 'แยกความลับไว้ฝั่งเซิร์ฟเวอร์' },
      { name: 'Database / Storage', role: 'จัดเก็บข้อมูลถาวร', note: 'มีโครงสร้างชัดและสำรองได้' },
    ],
    workflow: [
      { title: 'วางสเปกและโครงสร้างข้อมูล (Spec)', status: 'active', owner: 'both', note: 'สรุป Core Flow, หน้าจอหลัก และตารางข้อมูลก่อนเขียนโค้ด' },
      { title: 'สร้าง Core MVP ให้ใช้งานได้จริง', status: 'planned', owner: 'ai', note: 'ประกอบหน้าจอ + API + บันทึกข้อมูลจริงครบวงจร' },
      { title: 'ทดสอบทุกเคสและเก็บหลักฐาน', status: 'planned', owner: 'both', note: 'เช็กบั๊ก ขอบเขตข้อมูล และทดลองใช้งานเหมือนผู้ใช้จริง' },
      { title: 'ปล่อยใช้งานและเข้า On Light', status: 'planned', owner: 'founder', note: 'กำหนดเลขเวอร์ชัน v1.0 เปิดหน้าเว็บจริง และเก็บฟีดแบ็กต่อเนื่อง' },
    ],
    acceptance: [
      { title: 'Flow หลักทำงานครบตั้งแต่ต้นจนจบโดยไม่ค้างหรือ error', evidence: '', note: '' },
      { title: 'บันทึก แก้ไข ลบ และโหลดข้อมูลซ้ำได้ถูกต้อง 100%', evidence: '', note: '' },
      { title: 'ระบุเวอร์ชัน ลิงก์ใช้งาน และคู่มือ/บริบท AI ครบถ้วน', evidence: '', note: '' },
    ],
  }),
  digital_product: Object.freeze({
    id: 'digital_product',
    label: 'สินค้าดิจิทัล / เทมเพลต / E-book',
    short: 'สินค้าดิจิทัล',
    category: 'digital_product',
    icon: 'sparkles',
    tagline: 'เทมเพลต คู่มือ E-book สติกเกอร์ ชุดไฟล์ หรือผลิตภัณฑ์ดาวน์โหลดพร้อมขาย',
    trackingField: 'channel',
    trackingLabel: 'ช่องทางขาย / ลิงก์หน้าร้าน (ถ้ามี)',
    trackingPlaceholder: 'เช่น Gumroad, LINE OA, เว็บไซต์หน้าร้าน',
    briefTemplate:
      'กลุ่มผู้ซื้อและปัญหาที่เขาอยากแก้:\nสิ่งส่งมอบที่ลูกค้าจะได้รับ (ไฟล์/จำนวน/รูปแบบ):\nจุดเด่นที่ทำให้แตกต่างจากของฟรีทั่วไป:\nราคาเป้าหมายและช่องทางจัดจำหน่าย:\nแผนอัปเดตหลังเปิดขาย:',
    features: [
      { title: 'โครงสร้างเนื้อหาและไฟล์ต้นฉบับหลักครบทุกหมวด', priority: 'must', note: 'จัดหมวดหมู่ชัดเจนพร้อมนำไปใช้ทันที' },
      { title: 'คู่มือเริ่มต้นใช้งาน (Quick Start Guide)', priority: 'must', note: 'ลดคำถามซ้ำและทำให้ลูกค้าใช้เป็นใน 5 นาที' },
      { title: 'ภาพตัวอย่างสินค้าและคำอธิบายหน้าขาย', priority: 'should', note: 'เห็นภาพผลลัพธ์จริงก่อนตัดสินใจซื้อ' },
      { title: 'ชุดไฟล์แพ็กเกจพร้อมส่งมอบและตรวจไฟล์เสีย', priority: 'must', note: 'ตั้งชื่อไฟล์และเลขรุ่นชัดเจน' },
    ],
    systems: [
      { name: 'เครื่องมือผลิตชิ้นงาน', role: 'ออกแบบและสร้างไฟล์ต้นฉบับ', note: 'เก็บไฟล์ต้นฉบับแยกจากไฟล์ส่งมอบ' },
      { name: 'แพลตฟอร์มขายและจัดส่งไฟล์', role: 'รับชำระเงินและส่งลิงก์ดาวน์โหลด', note: 'รองรับการอัปเดตไฟล์เวอร์ชันใหม่' },
      { name: 'ช่องทางโปรโมต / รับฟีดแบ็ก', role: 'สื่อสารกับผู้ซื้อ', note: 'เก็บคำติชมเพื่อออกรุ่นถัดไป' },
    ],
    workflow: [
      { title: 'วางโจทย์ผู้ซื้อและโครงสร้างสินค้า', status: 'active', owner: 'founder', note: 'สรุปกลุ่มเป้าหมาย สิ่งที่ลูกค้าได้ และจุดขายหลัก' },
      { title: 'ผลิตไฟล์ต้นฉบับและคู่มือใช้งาน', status: 'planned', owner: 'both', note: 'สร้างเนื้อหา/ชิ้นงานหลักจนครบทุกส่วน' },
      { title: 'ตรวจคุณภาพไฟล์และจัดทำหน้าขาย', status: 'planned', owner: 'both', note: 'ทดสอบดาวน์โหลด เปิดไฟล์จริง และจัดภาพตัวอย่าง' },
      { title: 'เปิดขายและติดตามผลใน On Light', status: 'planned', owner: 'founder', note: 'เผยแพร่หน้าร้าน บันทึกเวอร์ชันสินค้า และเก็บฟีดแบ็กผู้ซื้อ' },
    ],
    acceptance: [
      { title: 'ไฟล์ส่งมอบทุกชิ้นเปิดใช้งานได้สมบูรณ์ไม่เสียหาย', evidence: '', note: '' },
      { title: 'รายละเอียดหน้าขายตรงกับไฟล์จริงที่ลูกค้าได้รับ', evidence: '', note: '' },
      { title: 'ทดสอบขั้นตอนสั่งซื้อ/ดาวน์โหลดตั้งแต่ต้นจนจบแล้ว', evidence: '', note: '' },
    ],
  }),
  ai_automation: Object.freeze({
    id: 'ai_automation',
    label: 'เครื่องมือ AI / ระบบอัตโนมัติ',
    short: 'AI & Automation',
    category: 'software',
    icon: 'cloud',
    tagline: 'AI Agent, Workflow อัตโนมัติ, ตัวเชื่อม API/MCP หรือบอทลดงานซ้ำ',
    trackingField: 'environment',
    trackingLabel: 'ตัวเชื่อม / Endpoint / โฟลเดอร์รันงาน',
    trackingPlaceholder: 'เช่น Webhook, MCP Bridge, Script Path',
    briefTemplate:
      'งานซ้ำที่ต้องการลดเวลา (ปัจจุบันใช้เวลากี่นาที/ครั้ง):\nข้อมูลขาเข้า (Input) และรูปแบบผลลัพธ์ขาออก (Output):\nเครื่องมือ/API ที่ต้องเชื่อมต่อ:\nขอบเขตอำนาจและข้อห้าม (Guardrails / Human-in-the-loop):\nวิธีตรวจว่าผลลัพธ์ถูกต้อง:',
    features: [
      { title: 'ตัวรับ Input / Trigger และตรวจความถูกต้องข้อมูล', priority: 'must', note: 'ป้องกันข้อมูลผิดรูปแบบก่อนส่งเข้า AI' },
      { title: 'Prompt / กติกาประมวลผลและจัดโครงสร้าง Output', priority: 'must', note: 'ได้ผลลัพธ์ตรงฟอร์แมตที่นำไปใช้ต่อได้' },
      { title: 'กลไกป้องกันข้อผิดพลาดและยืนยันก่อนทำรายการสำคัญ', priority: 'must', note: 'ไม่แก้ไขหรือลบข้อมูลจริงโดยพลการ' },
      { title: 'บันทึกประวัติการรันและเวลาที่ประหยัดได้จริง', priority: 'should', note: 'วัดความคุ้มค่าและไล่ตรวจย้อนหลังได้' },
    ],
    systems: [
      { name: 'AI Model / Agent', role: 'วิเคราะห์และสร้างผลลัพธ์', note: 'กำหนดบทบาทและข้อจำกัดชัดเจน' },
      { name: 'Connector / API / Bridge', role: 'เชื่อมข้อมูลกับระบบจริง', note: 'จัดการสิทธิ์และคีย์อย่างปลอดภัย' },
      { name: 'Log & Verification', role: 'ตรวจผลและเก็บหลักฐาน', note: 'รู้ทันทีเมื่อรันสำเร็จหรือติดขัด' },
    ],
    workflow: [
      { title: 'นิยาม Input / Output และข้อห้าม', status: 'active', owner: 'founder', note: 'ระบุชัดว่าอะไรทำอัตโนมัติได้และอะไรต้องรออนุมัติ' },
      { title: 'ต่อตัวเชื่อมและสร้างต้นแบบ Workflow', status: 'planned', owner: 'ai', note: 'เชื่อม API/เครื่องมือและรันรอบแรกกับข้อมูลตัวอย่าง' },
      { title: 'ทดสอบเคสจริงและเคสผิดพลาด (Edge Cases)', status: 'planned', owner: 'both', note: 'เช็กความแม่นยำ ความปลอดภัย และระบบกันรันซ้ำ' },
      { title: 'เปิดรันจริงและติดตามผลใน On Light', status: 'planned', owner: 'founder', note: 'ติดตามบั๊ก ปรับ Prompt และจดฟีดแบ็กระยะยาว' },
    ],
    acceptance: [
      { title: 'รันกับข้อมูลจริงผ่านโดยไม่สร้างข้อมูลมั่วหรือทำรายการซ้ำ', evidence: '', note: '' },
      { title: 'เมื่อเชื่อมต่อล้มเหลว ระบบแจ้งเตือนชัดและไม่ทำข้อมูลเสียหาย', evidence: '', note: '' },
      { title: 'มีตัวอย่างผลลัพธ์จริงและคู่มือรันงานพร้อมส่งต่อ', evidence: '', note: '' },
    ],
  }),
  website_store: Object.freeze({
    id: 'website_store',
    label: 'เว็บไซต์ / Landing Page / ร้านค้า',
    short: 'เว็บไซต์ / ร้านค้า',
    category: 'digital_product',
    icon: 'sun',
    tagline: 'หน้าเว็บแบรนด์, Landing Page ปิดการขาย, พอร์ตโฟลิโอ หรือหน้าร้านออนไลน์',
    trackingField: 'channel',
    trackingLabel: 'โดเมน / URL หน้าเว็บ (ถ้ามี)',
    trackingPlaceholder: 'เช่น https://yourdomain.com',
    briefTemplate:
      'เป้าหมายหลักของหน้าเว็บ (ขาย / เก็บ Lead / แสดงผลงาน):\nกลุ่มผู้เข้าชมหลัก:\nโครงสร้างหน้า/เซกชันที่ต้องมี:\nโทนภาพและอารมณ์แบรนด์:\nปุ่มเรียกให้ทำ (Primary CTA) และช่องทางรับฟีดแบ็ก:',
    features: [
      { title: 'ส่วนเปิด (Hero) ที่สื่อสารคุณค่าและปุ่ม CTA ชัดเจน', priority: 'must', note: 'เข้าใจภายใน 5 วินาทีว่าเว็บนี้ช่วยอะไร' },
      { title: 'หน้ารายละเอียดสินค้า / บริการ / ผลงานพร้อมหลักฐานจริง', priority: 'must', note: 'มีข้อมูลจริงครบไม่ใช้ข้อความหลอก' },
      { title: 'ฟอร์มติดต่อ / สั่งซื้อ / รับฟีดแบ็กหน้าเว็บที่ใช้งานได้จริง', priority: 'must', note: 'ส่งข้อมูลเข้าช่องทางที่ตรวจสอบได้' },
      { title: 'รองรับมือถือ โหลดไว และตั้งค่า Title/SEO พื้นฐานครบ', priority: 'should', note: 'แชร์ลิงก์แล้วขึ้นชื่อและคำอธิบายถูกต้อง' },
    ],
    systems: [
      { name: 'Web Frontend / CMS', role: 'โครงสร้างและดีไซน์หน้าเว็บ', note: 'แก้ข้อความและอัปเดตหน้าได้ง่าย' },
      { name: 'Domain & Hosting', role: 'เผยแพร่หน้าเว็บจริง', note: 'รองรับ HTTPS และอัปเดตไว' },
      { name: 'Form / Analytics', role: 'รับฟีดแบ็กและวัดผลหน้าเว็บ', note: 'ส่งข้อมูลกลับมาปรับปรุงใน On Light' },
    ],
    workflow: [
      { title: 'วางโครงหน้าเว็บและข้อความหลัก (Copy)', status: 'active', owner: 'founder', note: 'กำหนดโครงเซกชัน ข้อเสนอหลัก และ CTA' },
      { title: 'ออกแบบและประกอบหน้าเว็บจริง', status: 'planned', owner: 'ai', note: 'จัดวางหน้าจอ คอนทราสต์ และภาพประกอบครบทุกส่วน' },
      { title: 'ตรวจบนมือถือ ความเร็ว และทดสอบทุกปุ่ม/ฟอร์ม', status: 'planned', owner: 'both', note: 'ไม่มีลิงก์เสีย ภาพแตก หรือปุ่มล้นจอ' },
      { title: 'เผยแพร่โดเมนจริงและเข้า On Light', status: 'planned', owner: 'founder', note: 'เปิดใช้งานจริงและเก็บฟีดแบ็กผู้เข้าชมต่อเนื่อง' },
    ],
    acceptance: [
      { title: 'แสดงผลสวยงามและอ่านง่ายทั้งหน้าจอคอมและมือถือ', evidence: '', note: '' },
      { title: 'ลิงก์ ปุ่ม CTA และฟอร์มติดต่อทุกจุดทำงานได้จริง', evidence: '', note: '' },
      { title: 'ข้อมูล Title, คำอธิบาย และช่องทางติดต่อตรงกับปัจจุบัน', evidence: '', note: '' },
    ],
  }),
  content_course: Object.freeze({
    id: 'content_course',
    label: 'คอร์ส / คอนเทนต์ / ช่องสื่อ',
    short: 'คอร์ส / คอนเทนต์',
    category: 'digital_product',
    icon: 'palette',
    tagline: 'คอร์สออนไลน์ ซีรีส์วิดีโอ บทความชุด พอดแคสต์ หรือแคมเปญคอนเทนต์ระยะยาว',
    trackingField: 'channel',
    trackingLabel: 'ช่องทางเผยแพร่หลัก (YouTube / เว็บ / เพจ)',
    trackingPlaceholder: 'เช่น YouTube, Substack, Facebook Page',
    briefTemplate:
      'แก่นเรื่องและผลลัพธ์ที่ผู้ชม/ผู้เรียนจะได้:\nกลุ่มผู้ชมเป้าหมาย:\nรูปแบบสื่อและจำนวนตอน/ชิ้น:\nโทนการเล่าเรื่องและสไตล์ภาพ:\nช่องทางเผยแพร่และแผนต่อยอด:',
    features: [
      { title: 'โครงหัวข้อ/บทเรียนทั้งหมดและลำดับการเล่าเรื่อง', priority: 'must', note: 'เห็นภาพรวมทุกตอนก่อนเริ่มผลิต' },
      { title: 'สคริปต์และชิ้นงานต้นฉบับหลัก', priority: 'must', note: 'เนื้อหากระชับ นำไปใช้ได้จริง' },
      { title: 'ภาพปก ชื่อตอน และข้อความโปรโมต', priority: 'should', note: 'ดึงดูดตรงกลุ่มและสื่อสารตรงเนื้อหา' },
      { title: 'แผนเผยแพร่และเก็บคำถามผู้ชมเพื่อทำตอนเสริม', priority: 'later', note: 'ต่อยอดจากฟีดแบ็กจริงใน On Light' },
    ],
    systems: [
      { name: 'เครื่องมือเขียนสคริปต์ / จัดโครง', role: 'วางแผนและร่างเนื้อหา', note: 'ทำงานร่วมกับ AI ได้สะดวก' },
      { name: 'เครื่องมือผลิตและตัดต่อสื่อ', role: 'จัดทำภาพ/เสียง/วิดีโอ', note: 'คุมมาตรฐานคุณภาพให้สม่ำเสมอ' },
      { name: 'แพลตฟอร์มเผยแพร่', role: 'ลงชิ้นงานและเก็บสถิติ/คอมเมนต์', note: 'นำเสียงตอบรับกลับมาปรับรุ่นถัดไป' },
    ],
    workflow: [
      { title: 'วางแก่นเรื่องและโครงทุกตอน', status: 'active', owner: 'founder', note: 'ตกลงเป้าหมายผู้ชมและโครงหัวข้อทั้งหมด' },
      { title: 'ร่างสคริปต์และผลิตชิ้นงานต้นฉบับ', status: 'planned', owner: 'both', note: 'เขียน/อัด/จัดทำเนื้อหาหลักตามแผน' },
      { title: 'ตรวจทาน ตัดต่อ และจัดชุดเผยแพร่', status: 'planned', owner: 'both', note: 'เช็กคำผิด ภาพ เสียง และหน้าปกให้เรียบร้อย' },
      { title: 'เผยแพร่และติดตามเสียงตอบรับใน On Light', status: 'planned', owner: 'founder', note: 'ปล่อยชิ้นงานและรวบรวมคำถาม/ฟีดแบ็กผู้ชม' },
    ],
    acceptance: [
      { title: 'เนื้อหาครบตามโครงที่วางไว้และตรงประเด็นผู้ชม', evidence: '', note: '' },
      { title: 'ตรวจทานข้อความ ภาพ และเสียงแล้วไม่มีจุดผิดพลาดสำคัญ', evidence: '', note: '' },
      { title: 'เผยแพร่ครบทุกช่องทางพร้อมลิงก์อ้างอิง', evidence: '', note: '' },
    ],
  }),
  ops_general: Object.freeze({
    id: 'ops_general',
    label: 'งานระบบภายใน / ปฏิบัติการ',
    short: 'ระบบงาน / ทั่วไป',
    category: 'general',
    icon: 'leaf',
    tagline: 'วางระบบการทำงาน SOP โปรเจกต์ส่วนตัว หรืองานปฏิบัติการที่ต้องติดตามต่อเนื่อง',
    trackingField: '',
    trackingLabel: '',
    trackingPlaceholder: '',
    briefTemplate:
      'เป้าหมายของงานนี้:\nขอบเขตและสิ่งที่จะส่งมอบ:\nผู้เกี่ยวข้อง / เครื่องมือหลัก:\nกรอบเวลาหรือเงื่อนไขสำคัญ:\nเกณฑ์จบงาน:',
    features: [
      { title: 'ขอบเขตงานและเป้าหมายที่วัดผลได้ชัด', priority: 'must', note: 'ทุกคนและ AI เข้าใจตรงกัน' },
      { title: 'รายการขั้นตอนและเอกสารอ้างอิงหลัก', priority: 'must', note: 'ทำงานซ้ำหรือส่งต่อได้ง่าย' },
      { title: 'สรุปผลและบทเรียนหลังจบงาน', priority: 'should', note: 'เก็บไว้ใช้ต่อยอดรอบหน้า' },
    ],
    systems: [
      { name: 'เครื่องมือทำงานหลัก', role: 'จัดการงานและเอกสาร', note: 'รวมทุกอย่างไว้จุดเดียว' },
      { name: 'คลังเอกสาร / หลักฐาน', role: 'เก็บไฟล์และบันทึกสำคัญ', note: 'ค้นหาย้อนหลังได้ง่าย' },
    ],
    workflow: [
      { title: 'กำหนดขอบเขตและเป้าหมายให้ชัด', status: 'active', owner: 'founder', note: 'สรุปสิ่งที่ต้องทำและเกณฑ์จบงาน' },
      { title: 'ลงมือดำเนินการตามรายการ', status: 'planned', owner: 'both', note: 'แบ่งงานระหว่างฉันกับ AI และอัปเดตหลักฐาน' },
      { title: 'ตรวจรับและสรุปผล', status: 'planned', owner: 'founder', note: 'ยืนยันความครบถ้วนและส่งเข้าติดตามผลหากต้องดูแลต่อ' },
    ],
    acceptance: [
      { title: 'ดำเนินการครบตามขอบเขตที่ตกลงไว้', evidence: '', note: '' },
      { title: 'มีหลักฐานหรือบันทึกสรุปผลเก็บไว้เรียบร้อย', evidence: '', note: '' },
    ],
  }),
});

function resolveProjectType(project) {
  const key = project?.projectType;
  if (key && Object.hasOwn(PROJECT_TYPES, key)) return PROJECT_TYPES[key];
  const cat = project?.category || 'general';
  if (cat === 'software') return PROJECT_TYPES.web_app;
  if (cat === 'digital_product') return PROJECT_TYPES.digital_product;
  return PROJECT_TYPES.ops_general;
}

function progress(project) {
  const tasks = project.tasks || [];
  return tasks.length ? Math.round(tasks.filter(t => t.done).length / tasks.length * 100) : 0;
}

function projectArea(project) {return ['completed','tracking','developing','review'].includes(project.status)?'moon':'sun';}
function projectZone(project) {
  const s = project?.status;
  if (s === 'planning' || s === 'paused') return 'upcoming';
  if (s === 'active' || s === 'developing') return 'on_path';
  if (s === 'tracking' || s === 'review' || s === 'completed') return 'on_light';
  return 'upcoming';
}
function futureSummary(state, crystal = { cards: [], summaries: [] }) {
  const projects = Array.isArray(state?.projects) ? state.projects : [];
  const byStatus = { planning: 0, paused: 0, active: 0, developing: 0, tracking: 0, completed: 0 };
  let upcoming = 0, onPath = 0, onLight = 0;
  let openTasks = 0, founderTasks = 0, aiTasks = 0;
  let openBugs = 0, fixedBugs = 0, newFeedbacks = 0, totalReleases = 0;
  let pinnedToday = 0, blockedProjects = 0;
  for (const p of projects) {
    const z = projectZone(p);
    if (z === 'upcoming') upcoming++;
    else if (z === 'on_path') onPath++;
    else onLight++;
    if (p.pinnedToday && z === 'on_path') pinnedToday++;
    if (String(p.blocker || '').trim()) blockedProjects++;
    const canon = p.status === 'review' ? 'tracking' : p.status;
    if (Object.hasOwn(byStatus, canon)) byStatus[canon]++;
    for (const t of p.tasks || []) {
      if (!t.done) {
        openTasks++;
        if (t.assignedTo === 'ai') aiTasks++;
        else founderTasks++;
      }
    }
    totalReleases += (p.releases || []).length;
    for (const b of p.bugs || []) {
      if (b.status === 'fixed') fixedBugs++;
      else openBugs++;
    }
    for (const f of p.feedbacks || []) {
      if ((f.status || 'new') === 'new') newFeedbacks++;
    }
  }
  const ideaCards = Array.isArray(crystal?.cards) ? crystal.cards.length : 0;
  const ideaSummaries = Array.isArray(crystal?.summaries) ? crystal.summaries.length : 0;
  return {
    total: projects.length,
    upcoming,
    onPath,
    onLight,
    pinnedToday,
    blockedProjects,
    byStatus,
    openTasks,
    founderTasks,
    aiTasks,
    openBugs,
    fixedBugs,
    newFeedbacks,
    totalReleases,
    ideaCards,
    ideaSummaries,
  };
}
function dashboard(state) {
  return {total:state.projects.length,sun:state.projects.filter(p=>projectArea(p)==='sun').length,
    moon:state.projects.filter(p=>projectArea(p)==='moon').length,pendingTasks:state.projects.flatMap(p=>p.tasks).filter(t=>!t.done).length,
    completed:state.projects.filter(p=>p.status==='completed').length,tracking:state.projects.filter(p=>['tracking','review'].includes(p.status)).length,
    developing:state.projects.filter(p=>p.status==='developing').length};
}
// Display-only grouping; never rewrite a project's stored status.
function projectBoard(projects) {
  const columns={active:[],testing:[],waiting:[],other:[]};
  for(const p of projects){const column=['active','developing'].includes(p.status)?'active':['tracking','review'].includes(p.status)?'waiting':'other';columns[column].push(p);}
  return columns;
}
function nextProjectWork(project) {return project.milestone?.trim()||(project.tasks||[]).find(t=>!t.done)?.title||'ยังไม่ได้กำหนดงานถัดไป';}
function projectLinks(project) {
  const values=[{label:'ลิงก์ทดสอบ / ใช้งาน',value:project.tracking?.environment},...(project.fields||[]).filter(f=>f.type==='url')],seen=new Set(),links=[];
  for(const item of values){if(typeof item.value!=='string')continue;try{const u=new URL(item.value.trim());if(!['https:','http:'].includes(u.protocol)||!u.hostname||u.username||u.password||seen.has(u.href))continue;seen.add(u.href);links.push({label:item.label||'ลิงก์โปรเจกต์',url:u.href});}catch{}}
  return links;
}
function projectUpdateAge(project,now=Date.now()) {
  const stamp=Date.parse(project.updatedAt);return Number.isFinite(stamp)&&stamp<=now?Math.floor((now-stamp)/86400000):null;
}
function hasNextProjectWork(project) {return !!(project.milestone?.trim()||(project.tasks||[]).some(t=>!t.done));}
function selectProjects(projects,{scope='all',zone='all',category='all',status='all',query='',quick='all',sort='updated',now=Date.now()}={}) {
  const term=query.trim().toLocaleLowerCase('th');
  const selected=projects.filter(p=>(scope==='all'||projectArea(p)===scope)&&(zone==='all'||projectZone(p)===zone)&&(category==='all'||(p.category||'general')===category)&&(status==='all'||p.status===status)&&[p.title,p.description,p.lead,p.milestone,p.tracking?.version].some(s=>String(s||'').toLocaleLowerCase('th').includes(term)));
  const list=selected.filter(p=>quick==='links'?projectLinks(p).length>0:quick==='no-next'?!hasNextProjectWork(p):quick==='stale'?['tracking','review'].includes(p.status)&&projectUpdateAge(p,now)!==null&&projectUpdateAge(p,now)>7:true);
  return list.sort((a,b)=>{const byName=String(a.title).localeCompare(String(b.title),'th',{numeric:true});return sort==='name'?byName:sort==='status'?String(a.status).localeCompare(String(b.status))||byName:((Date.parse(b.updatedAt)||0)-(Date.parse(a.updatedAt)||0))||byName;});
}
function metrics(state) {
  const hours = state.projects.reduce((n,p) => n + p.hoursSaved, 0);
  const tasks = state.projects.flatMap(p => p.tasks);
  const done = tasks.filter(t => t.done).length;
  return {
    hours, value: hours * state.settings.hourlyRate,
    revenue: state.products.reduce((n,p) => n + p.revenue, 0),
    freedom: Math.min(100, hours / state.settings.goalHours * 100),
    active: state.projects.filter(p => p.status === 'active').length,
    review: state.projects.filter(p => p.status === 'review').length,
    done, tasks: tasks.length, progress: tasks.length ? Math.round(done / tasks.length * 100) : 0
  };
}

function makeReport(project, id, createdAt) {
  return {id, projectId:project.id, title:project.title, hoursSaved:project.hoursSaved,
    progress:progress(project), note:project.note, createdAt};
}
function mergeEdits(base, edited, current, approved={}) {
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const value=structuredClone(current),conflicts=[];
  for(const key of Object.keys(edited)) {
    if(equal(edited[key],base[key]))continue;
    if(!equal(current[key],base[key])&&!equal(current[key],edited[key])
       &&!(Object.hasOwn(approved,key)&&equal(approved[key],current[key])))conflicts.push(key);
    else value[key]=structuredClone(edited[key]);
  }
  return {value,conflicts};
}
function projectRoadmapSummary(project) {
  const steps = Array.isArray(project?.workflow) ? project.workflow : [];
  const tasks = Array.isArray(project?.tasks) ? project.tasks : [];
  const doneSteps = steps.filter(s => s.status === 'done');
  const activeStep = steps.find(s => s.status === 'active') || steps.find(s => s.status === 'paused') || null;
  const activeIdx = activeStep ? steps.indexOf(activeStep) : -1;
  const nextStep = activeIdx >= 0
    ? (steps.slice(activeIdx + 1).find(s => s.status === 'planned') || steps.find(s => s.status === 'planned') || null)
    : (steps.find(s => s.status === 'planned') || null);
  const founderTasks = tasks.filter(t => !t.done && t.assignedTo !== 'ai');
  const aiTasks = tasks.filter(t => !t.done && t.assignedTo === 'ai');
  let handoff = 'none';
  if (activeStep?.owner && ['founder', 'ai', 'both'].includes(activeStep.owner)) {
    handoff = activeStep.owner;
  } else if (project?.handoffOwner && ['founder', 'ai', 'both'].includes(project.handoffOwner)) {
    handoff = project.handoffOwner;
  } else if (founderTasks.length && aiTasks.length) {
    handoff = 'both';
  } else if (aiTasks.length) {
    handoff = 'ai';
  } else if (founderTasks.length) {
    handoff = 'founder';
  } else if (project?.autonomy === 'autonomous_90') {
    handoff = 'ai';
  } else if (project?.autonomy === 'manual_lead') {
    handoff = 'founder';
  } else if (steps.length || tasks.length) {
    handoff = 'both';
  }
  const status = project?.status;
  const stage = status === 'completed'
    ? 'done'
    : ['active', 'developing'].includes(status)
      ? 'now'
      : ['tracking', 'review'].includes(status)
        ? 'followup'
        : 'later';
  const stepProgress = steps.length
    ? Math.round((doneSteps.length / steps.length) * 100)
    : progress(project);
  return {
    steps,
    doneSteps,
    activeStep,
    activeIndex: activeIdx,
    nextStep,
    stepProgress,
    founderTasks,
    aiTasks,
    handoff,
    stage,
  };
}

function roadmapStages(projects) {
  const lanes = { now: [], followup: [], later: [], done: [] };
  for (const p of projects || []) {
    const { stage } = projectRoadmapSummary(p);
    lanes[stage].push(p);
  }
  return lanes;
}

function buildSharedAiContext({ project, settings = {}, crystal = { cards: [], summaries: [] }, updates = [] } = {}) {
  if (!project) return '';
  const summary = projectRoadmapSummary(project);
  const statusLabels = {
    planning: 'วางแผน',
    active: 'กำลังทำ',
    tracking: 'ติดตามผล',
    review: 'ติดตามผล',
    developing: 'กำลังพัฒนา',
    paused: 'พักชั่วคราว',
    completed: 'เสร็จแล้ว',
  };
  const handoffLabels = {
    founder: 'ฝั่งฉัน (เจ้าของตัดสินใจ/ลงมือ)',
    ai: 'ฝั่ง AI (กำลังทำ/รอส่งผล)',
    both: 'ทำร่วมกัน (ฉัน + AI)',
    none: 'ยังไม่ระบุผู้ถือไม้ผลัด',
  };
  const ownerTag = owner => (owner === 'ai' ? 'AI' : owner === 'founder' ? 'ฉัน' : owner === 'both' ? 'ฉัน + AI' : '');
  const lines = [`# Shared Roadmap Context — ${project.title}`];
  if (settings?.futurePurpose?.trim()) {
    lines.push(`\n## เป้าหมายอนาคต (North Star)\n${settings.futurePurpose.trim()}`);
  }
  const zoneLabels = {
    upcoming: 'Upcoming Project (ไอเดีย / วางแผน)',
    on_path: 'On Path (กำลังดำเนินการ)',
    on_light: 'On Light (ติดตามผลระยะยาว)',
  };
  const pType = resolveProjectType(project);
  const meta = [
    `- ประเภทโปรเจกต์ (เทมเพลตกลาง): ${pType.label}`,
    `- โซนงานปัจจุบัน: ${zoneLabels[projectZone(project)]}`,
    `- สถานะปัจจุบัน: ${statusLabels[project.status] || project.status} (${projectArea(project) === 'moon' ? 'Moon' : 'Sun'})`,
    `- ความคืบหน้างานย่อย: ${progress(project)}% (${(project.tasks || []).filter(t => t.done).length}/${(project.tasks || []).length})`,
    `- ผู้ถือไม้ผลัดตอนนี้: ${handoffLabels[summary.handoff]}`,
  ];
  if (project.pinnedToday) meta.push('- โฟกัสวันนี้ (Pinned Today): ใช่ — ปักหมุดเป็นงานหลักวันนี้');
  if (String(project.blocker || '').trim()) meta.push(`- จุดติดขัด / สิ่งที่รออยู่ (Blocker): ${String(project.blocker).trim()}`);
  if (project.tracking?.version?.trim()) meta.push(`- เวอร์ชันปัจจุบัน: ${project.tracking.version.trim()}`);
  if (project.tracking?.environment?.trim()) meta.push(`- ลิงก์หน้าเว็บ / สภาพแวดล้อม: ${project.tracking.environment.trim()}`);
  if (project.lead?.trim()) meta.push(`- ผู้ช่วย / Lead: ${project.lead.trim()}`);
  if (project.milestone?.trim()) meta.push(`- เป้าหมายถัดไป (Milestone): ${project.milestone.trim()}`);
  lines.push(`\n## ภาพรวมตอนนี้\n${meta.join('\n')}`);
  if (project.description?.trim()) {
    lines.push(`\n## คำอธิบายโปรเจกต์\n${project.description.trim()}`);
  }
  const features = Array.isArray(project.features) ? project.features : [];
  const systems = Array.isArray(project.systems) ? project.systems : [];
  if (features.length || systems.length) {
    const planBlocks = [];
    if (features.length) {
      const prioLabel = { must: 'จำเป็น', should: 'ควรมี', later: 'เฟสถัดไป' };
      planBlocks.push(
        '### ฟีเจอร์ที่วางแผนไว้\n' +
          features.map(f => `- [${f.done ? 'x' : ' '}] ${f.title} (${prioLabel[f.priority] || 'จำเป็น'})${f.note?.trim() ? ` — ${f.note.trim()}` : ''}`).join('\n')
      );
    }
    if (systems.length) {
      planBlocks.push(
        '### ระบบและเครื่องมือที่เลือกใช้\n' +
          systems.map(s => `- **${s.name}**${s.role?.trim() ? ` (${s.role.trim()})` : ''}${s.note?.trim() ? `: ${s.note.trim()}` : ''}`).join('\n')
      );
    }
    lines.push(`\n## 01. วางแผน (ฟีเจอร์ & ระบบที่เลือกใช้)\n${planBlocks.join('\n\n')}`);
  }
  if (summary.steps.length) {
    const stepLines = summary.steps.map((step, i) => {
      const mark = step.status === 'done'
        ? '[x] เสร็จแล้ว'
        : step.status === 'active'
          ? '[→] กำลังทำตอนนี้'
          : step.status === 'paused'
            ? '[||] พักไว้'
            : '[ ] ถัดไป';
      const extras = [ownerTag(step.owner) ? `ผู้ถือไม้ผลัด: ${ownerTag(step.owner)}` : '', step.targetDate ? `เป้าหมาย: ${step.targetDate}` : ''].filter(Boolean);
      const parts = [`${i + 1}. ${mark} ${step.title}${extras.length ? ` (${extras.join(' · ')})` : ''}`];
      if (step.note?.trim()) parts.push(`   เกณฑ์จบ: ${step.note.trim().replace(/\n+/g, ' / ')}`);
      if (step.evidence?.trim()) parts.push(`   หลักฐาน: ${step.evidence.trim().replace(/\n+/g, ' / ')}`);
      if (step.keyValues?.trim()) parts.push(`   ค่าสำคัญ: ${step.keyValues.trim().replace(/\n+/g, ' · ')}`);
      return parts.join('\n');
    });
    lines.push(`\n## 02. ลงมือ — เส้นทางโร้ดแมพ (${summary.doneSteps.length}/${summary.steps.length} ขั้นเสร็จแล้ว)\n${stepLines.join('\n')}`);
  } else {
    lines.push('\n## 02. ลงมือ — เส้นทางโร้ดแมพ\n- ยังไม่ได้วางขั้นตอนในเส้นทางการทำงาน');
  }
  const taskSections = [];
  if (summary.aiTasks.length) {
    taskSections.push('### งานค้างฝั่ง AI\n' + summary.aiTasks.map(t => `- [ ] ${t.title}`).join('\n'));
  }
  if (summary.founderTasks.length) {
    taskSections.push('### งานค้างฝั่งฉัน (เจ้าของ)\n' + summary.founderTasks.map(t => `- [ ] ${t.title}`).join('\n'));
  }
  if (taskSections.length) {
    lines.push(`\n## งานย่อยที่รอทำ\n${taskSections.join('\n\n')}`);
  }
  const acceptance = Array.isArray(project.acceptance) ? project.acceptance : [];
  if (acceptance.length) {
    const passed = acceptance.filter(a => a.passed).length;
    lines.push(
      `\n## 03. ตรวจรับ (${passed}/${acceptance.length} ข้อผ่านแล้ว)\n` +
        acceptance.map(a => `- [${a.passed ? 'x' : ' '}] ${a.title}${a.evidence?.trim() ? ` | หลักฐาน: ${a.evidence.trim()}` : ''}${a.note?.trim() ? ` (${a.note.trim()})` : ''}`).join('\n')
    );
  }
  const releases = Array.isArray(project.releases) ? project.releases : [];
  const bugs = Array.isArray(project.bugs) ? project.bugs : [];
  const feedbacks = Array.isArray(project.feedbacks) ? project.feedbacks : [];
  if (releases.length || bugs.length || feedbacks.length) {
    const onLightBlocks = [];
    if (releases.length) {
      onLightBlocks.push(
        '### เวอร์ชันและฟีเจอร์ที่เพิ่ม (Releases)\n' +
          releases.map(r => `- **${r.version}**${r.releasedAt ? ` (${r.releasedAt})` : ''}${r.addedFeatures?.trim() ? `: ${r.addedFeatures.trim().replace(/\n+/g, ' / ')}` : ''}${r.note?.trim() ? ` — ${r.note.trim().replace(/\n+/g, ' / ')}` : ''}`).join('\n')
      );
    }
    if (bugs.length) {
      const bugSt = { open: 'เปิดอยู่', fixing: 'กำลังแก้', fixed: 'แก้แล้ว' };
      const bugSev = { high: 'สูง', medium: 'กลาง', low: 'ต่ำ' };
      onLightBlocks.push(
        `### ติดตามการแก้ไขบั๊ก (${bugs.filter(b => b.status === 'fixed').length}/${bugs.length} แก้แล้ว)\n` +
          bugs.map(b => `- [${b.status === 'fixed' ? 'x' : ' '}] (${bugSt[b.status] || b.status} · ระดับ${bugSev[b.severity] || 'กลาง'}${b.foundVersion ? ` · ${b.foundVersion}` : ''}) ${b.title}${b.fixNote?.trim() ? ` | การแก้: ${b.fixNote.trim().replace(/\n+/g, ' / ')}` : ''}`).join('\n')
      );
    }
    if (feedbacks.length) {
      const fbSt = { new: 'ใหม่', planned: 'รับเข้าแผน', done: 'ทำแล้ว' };
      onLightBlocks.push(
        `### ฟีดแบ็กจากหน้าเว็บ / ผู้ใช้ (${feedbacks.length} รายการ)\n` +
          feedbacks.map(f => `- [${f.status === 'done' ? 'x' : ' '}] (${fbSt[f.status] || 'ใหม่'}${f.source?.trim() ? ` · ${f.source.trim()}` : ''}) ${f.message.trim().replace(/\n+/g, ' / ')}${f.note?.trim() ? ` → ${f.note.trim().replace(/\n+/g, ' / ')}` : ''}`).join('\n')
      );
    }
    lines.push(`\n## 04. On Light — ติดตามผลระยะยาว (เวอร์ชัน / บั๊ก / ฟีดแบ็ก)\n${onLightBlocks.join('\n\n')}`);
  }
  if (project.note?.trim()) {
    lines.push(`\n## บรีฟและข้อตกลง\n${project.note.trim()}`);
  }
  const memories = (crystal?.summaries || []).filter(s => s.projectId === project.id && s.publishedMemory);
  if (memories.length) {
    lines.push(
      '\n## Crystal Memory ที่ปักไว้\n' +
        memories.map(m => `### ${m.title}\n${String(m.content || '').trim().slice(0, 1500)}`).join('\n\n')
    );
  }
  if (Array.isArray(updates) && updates.length) {
    lines.push(
      '\n## อัปเดตล่าสุด\n' +
        updates.slice(0, 3).map(u => `- [${String(u.createdAt || '').slice(0, 10)}] (${u.actor || 'คุณ'}): ${String(u.text || '').trim()}`).join('\n')
    );
  }
  lines.push(
    '\n## กติกาการทำงานร่วมกัน (Human + AI Alignment)\n' +
      '- ยึดฟีเจอร์และระบบที่เลือกใช้ในส่วน "01. วางแผน" เป็นกรอบหลัก\n' +
      '- ยึดขั้นตอนที่ระบุว่า [→] กำลังทำตอนนี้ เป็นโฟกัสหลัก พร้อมระบุหลักฐานและค่าสำคัญเมื่อทำเสร็จ\n' +
      (String(project.blocker || '').trim() ? `- ให้ความสำคัญกับการคลี่คลายหรือคำนึงถึงจุดติดขัดนี้ก่อน: ${String(project.blocker).trim()}\n` : '') +
      '- ตรวจเทียบเกณฑ์ใน "03. ตรวจรับ" ก่อนส่งมอบ และติดตามเวอร์ชัน/บั๊ก/ฟีดแบ็กต่อเนื่องใน "04. On Light"'
  );
  return lines.join('\n').slice(0, 48000);
}

function slugifyRoadmapName(title, fallback = 'project') {
  const ascii = String(title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii || fallback;
}

function buildPortfolioMarkdown({ projects = [], settings = {}, crystal = { cards: [], summaries: [] } } = {}) {
  const statusLabels = {
    planning: 'วางแผน',
    active: 'กำลังทำ',
    tracking: 'ติดตามผล',
    review: 'ติดตามผล',
    developing: 'กำลังพัฒนา',
    paused: 'พักชั่วคราว',
    completed: 'เสร็จแล้ว',
  };
  const sumAll = futureSummary({ projects }, crystal);
  const byZone = {
    upcoming: projects.filter((p) => projectZone(p) === 'upcoming'),
    on_path: projects.filter((p) => projectZone(p) === 'on_path'),
    on_light: projects.filter((p) => projectZone(p) === 'on_light'),
  };
  const zoneDefs = [
    ['on_path', 'On Path — กำลังดำเนินการ'],
    ['on_light', 'On Light — ติดตามผลต่อเนื่องและระยะยาว'],
    ['upcoming', 'Upcoming Project — ไอเดียและแผนงาน'],
  ];
  const lines = [
    '# Dear My Future — On Future Central Roadmap',
    '',
    `> ส่งออกเมื่อ: ${new Date().toISOString().slice(0, 10)} · รวมทั้งหมด ${sumAll.total} โปรเจกต์`,
  ];
  if (settings?.futurePurpose?.trim()) {
    lines.push(`\n## เป้าหมายอนาคต (North Star)\n${settings.futurePurpose.trim()}`);
  }
  lines.push(
    `\n## สรุปตัวเลข On Future\n- โปรเจกต์ทั้งหมด: ${sumAll.total}\n- Upcoming Project (ไอเดีย/วางแผน): ${sumAll.upcoming} (และการ์ดไอเดีย Crystal ${sumAll.ideaCards} ใบ)\n- On Path (กำลังดำเนินการ): ${sumAll.onPath} (โฟกัสวันนี้ ${sumAll.pinnedToday}/3 · มีจุดติดขัด ${sumAll.blockedProjects})\n- On Light (ติดตามผลระยะยาว): ${sumAll.onLight}\n- งานค้างทั้งหมด: ${sumAll.openTasks} (ฉัน ${sumAll.founderTasks} / AI ${sumAll.aiTasks})\n- บั๊กเปิดอยู่: ${sumAll.openBugs} (แก้แล้ว ${sumAll.fixedBugs}) · ฟีดแบ็กใหม่: ${sumAll.newFeedbacks}`,
  );
  for (const [key, label] of zoneDefs) {
    const list = byZone[key];
    if (!list.length) continue;
    lines.push(`\n## ${label} (${list.length})`);
    for (const p of list) {
      const sum = projectRoadmapSummary(p);
      const features = Array.isArray(p.features) ? p.features : [];
      const systems = Array.isArray(p.systems) ? p.systems : [];
      const acceptance = Array.isArray(p.acceptance) ? p.acceptance : [];
      const releases = Array.isArray(p.releases) ? p.releases : [];
      const bugs = Array.isArray(p.bugs) ? p.bugs : [];
      const feedbacks = Array.isArray(p.feedbacks) ? p.feedbacks : [];
      const pType = resolveProjectType(p);
      lines.push(`\n### ${p.title}${p.pinnedToday ? ' [โฟกัสวันนี้]' : ''}`);
      lines.push(`- ประเภทโปรเจกต์: ${pType.short} · สถานะ: ${statusLabels[p.status] || p.status}`);
      if (String(p.blocker || '').trim()) lines.push(`- จุดติดขัด / สิ่งที่รออยู่: ${String(p.blocker).trim()}`);
      if (p.tracking?.version?.trim()) lines.push(`- เวอร์ชันปัจจุบัน: ${p.tracking.version.trim()}`);
      if (p.tracking?.environment?.trim()) lines.push(`- หน้าเว็บ / สภาพแวดล้อม: ${p.tracking.environment.trim()}`);
      lines.push(`- ความคืบหน้า: ${sum.stepProgress}% (${sum.steps.length ? `${sum.doneSteps.length}/${sum.steps.length} ขั้น` : `${progress(p)}% งานย่อย`})`);
      if (p.milestone?.trim()) lines.push(`- ก้าวถัดไป: ${p.milestone.trim()}`);
      if (systems.length) {
        lines.push(`- ระบบที่เลือกใช้: ${systems.map((s) => s.name).join(', ')}`);
      }
      if (features.length) {
        lines.push(`- ฟีเจอร์: ${features.filter((f) => f.done).length}/${features.length} พร้อม`);
      }
      if (sum.steps.length) {
        lines.push('- โร้ดแมพ:');
        for (const [idx, step] of sum.steps.entries()) {
          const mark = step.status === 'done' ? '[x]' : step.status === 'active' ? '[→]' : step.status === 'paused' ? '[||]' : '[ ]';
          lines.push(`  ${idx + 1}. ${mark} ${step.title}`);
          if (step.evidence?.trim()) lines.push(`     - หลักฐาน: ${step.evidence.trim().replace(/\n+/g, ' / ')}`);
          if (step.keyValues?.trim()) lines.push(`     - ค่าสำคัญ: ${step.keyValues.trim().replace(/\n+/g, ' · ')}`);
        }
      }
      if (acceptance.length) {
        lines.push(`- ตรวจรับ: ผ่าน ${acceptance.filter((a) => a.passed).length}/${acceptance.length} ข้อ`);
      }
      if (releases.length || bugs.length || feedbacks.length) {
        const openB = bugs.filter((b) => b.status !== 'fixed').length;
        const newFb = feedbacks.filter((f) => (f.status || 'new') === 'new').length;
        lines.push(`- On Light: ${releases.length} เวอร์ชัน · บั๊กเปิด ${openB}/${bugs.length} · ฟีดแบ็กใหม่ ${newFb}/${feedbacks.length}`);
      }
    }
  }
  return lines.join('\n').slice(0, 120000);
}

globalThis.FutureModel = Object.freeze({
  PROJECT_TYPES,
  resolveProjectType,
  progress,
  metrics,
  makeReport,
  mergeEdits,
  projectArea,
  projectZone,
  futureSummary,
  dashboard,
  projectBoard,
  nextProjectWork,
  projectLinks,
  projectUpdateAge,
  hasNextProjectWork,
  selectProjects,
  projectRoadmapSummary,
  roadmapStages,
  buildSharedAiContext,
  slugifyRoadmapName,
  buildPortfolioMarkdown,
});
})();
