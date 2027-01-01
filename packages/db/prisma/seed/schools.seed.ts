import type { PrismaClient } from "../../generated/client/client.ts";

// Use the latest announced graduate admissions names for all years (116 as of 2027-01-01).
// School and department slugs are stable content keys, even when a program is renamed.
// Tracks group related exams and may also cover departments listed only for faculty.

type DeptSeed = { slug: string; name: string; track: string };

// Exported for tools/content-sync (no live DB there).
export const SCHOOLS: {
  slug: string;
  name: string;
  shortName: string;
  admissionsUrl: string;
  departments: DeptSeed[];
}[] = [
  // ── 四大（台清交成）──────────────────────────────────────────
  {
    slug: "ntu",
    name: "國立臺灣大學",
    // 2027-01-01 https://www.ntu.edu.tw/
    shortName: "臺大",
    // 2027-01-01 https://www.aca.ntu.edu.tw/w/aca/LocalAdmissionClass_21072014071675661
    admissionsUrl: "https://www.aca.ntu.edu.tw/w/aca/LocalAdmissionClass_21072014071675661",
    departments: [
      { slug: "csie", name: "資訊工程學系", track: "cs" },
      { slug: "nm", name: "資訊網路與多媒體研究所", track: "cs" },
      { slug: "ee", name: "電機工程學系", track: "ee" },
      { slug: "elec", name: "電子工程學研究所", track: "ee" },
      { slug: "comm", name: "電信工程學研究所", track: "ee" },
      { slug: "photonics", name: "光電工程學研究所", track: "ee" },
      { slug: "im", name: "資訊管理學系", track: "info-mgmt" },
      // 管理學院 (師資軸擴充; 考科軸暫未涵蓋)
      // 2027-01-01 https://exam.aca.ntu.edu.tw/grab/Brochure/detail
      { slug: "ba", name: "商學研究所", track: "business-admin" },
      { slug: "accounting", name: "會計學系", track: "business-admin" },
      { slug: "finance", name: "財務金融學系", track: "finance" },
      { slug: "ib", name: "國際企業學系", track: "intl-business" },
    ],
  },
  {
    slug: "nthu",
    name: "國立清華大學",
    // 2027-01-01 https://www.nthu.edu.tw/
    shortName: "清大",
    // 2027-01-01 https://adms.site.nthu.edu.tw/p/412-1207-17261.php?Lang=zh-tw
    admissionsUrl: "https://adms.site.nthu.edu.tw/p/412-1207-17261.php?Lang=zh-tw",
    departments: [
      { slug: "cs", name: "資訊工程學系", track: "cs" }, // 官方英文 Department of Computer Science
      { slug: "isa", name: "資訊系統與應用研究所", track: "cs" },
      { slug: "isec", name: "資訊安全研究所", track: "cs" },
      { slug: "ee", name: "電機工程學系", track: "ee" },
      { slug: "elec", name: "電子工程研究所", track: "ee" },
      { slug: "comm", name: "通訊工程研究所", track: "ee" },
      { slug: "photonics", name: "光電工程研究所", track: "ee" },
      // 科技管理學院 (師資軸擴充; 考科軸暫未涵蓋)
      { slug: "econ", name: "經濟學系", track: "econ" },
      { slug: "qfin", name: "計量財務金融學系", track: "finance" },
      { slug: "tm", name: "科技管理研究所", track: "ind-mgmt" },
    ],
  },
  {
    slug: "nycu",
    name: "國立陽明交通大學",
    // 2027-01-01 https://www.nycu.edu.tw/
    shortName: "陽明交大",
    // 2027-01-01 https://exam.nycu.edu.tw/ma-me.html
    admissionsUrl: "https://exam.nycu.edu.tw/ma-me.html",
    departments: [
      // 資訊學院（資工系為大學部，研究所分五所）
      { slug: "cse", name: "資訊科學與工程研究所", track: "cs" },
      { slug: "net", name: "網路工程研究所", track: "cs" },
      { slug: "mm", name: "多媒體工程研究所", track: "cs" },
      // 2027-01-01 https://admission.cs.nycu.edu.tw/admission/345
      { slug: "dsci", name: "數據科學與工程研究所", track: "cs" },
      { slug: "isec", name: "資訊安全研究所", track: "cs" },
      // 電機學院
      { slug: "ee", name: "電機工程學系", track: "ee" },
      { slug: "elec", name: "電子研究所", track: "ee" },
      { slug: "comm", name: "電信工程研究所", track: "ee" },
      { slug: "ctrl", name: "電控工程研究所", track: "ee" },
      { slug: "photonics", name: "光電工程學系", track: "ee" },
      { slug: "semi", name: "半導體工程學系", track: "ee" },
      // 管理學院
      { slug: "iim", name: "資訊管理研究所", track: "info-mgmt" },
      // 管理學院 (師資軸擴充; 考科軸暫未涵蓋)
      { slug: "ms", name: "管理科學系", track: "business-admin" },
      { slug: "iem", name: "工業工程與管理學系", track: "ind-mgmt" },
      { slug: "tlm", name: "運輸與物流管理學系", track: "ind-mgmt" },
    ],
  },
  {
    slug: "ncku",
    name: "國立成功大學",
    // 2027-01-01 https://adms-acad.ncku.edu.tw/p/406-1044-227148%2Cr3265.php?Lang=zh-tw
    shortName: "成大",
    // 2027-01-01 https://adms-acad.ncku.edu.tw/p/406-1044-227148%2Cr3265.php?Lang=zh-tw
    admissionsUrl: "https://adms-acad.ncku.edu.tw/p/406-1044-227148%2Cr3265.php?Lang=zh-tw",
    departments: [
      { slug: "csie", name: "資訊工程學系", track: "cs" },
      { slug: "ee", name: "電機工程學系", track: "ee" },
      { slug: "micro", name: "微電子工程研究所", track: "ee" },
      // 2027-01-01 https://adms-acad.ncku.edu.tw/p/406-1044-227324%2Cr2763.php?Lang=zh-tw
      { slug: "cce", name: "通訊工程研究所", track: "ee" },
      { slug: "iim", name: "資訊管理研究所", track: "info-mgmt" },
      // 管理學院 (師資軸擴充; 考科軸暫未涵蓋)
      { slug: "ba", name: "企業管理學系", track: "business-admin" },
      { slug: "accounting", name: "會計學系", track: "business-admin" },
      { slug: "finance", name: "財務金融研究所", track: "finance" },
      { slug: "ib", name: "國際企業研究所", track: "intl-business" },
      // 2027-01-01 https://adms-acad.ncku.edu.tw/p/406-1044-227324%2Cr2763.php?Lang=zh-tw
      { slug: "stat", name: "統計與資料科學學系", track: "stat" },
      { slug: "tm", name: "交通管理科學系", track: "ind-mgmt" },
    ],
  },
  // ── 政大（無工學院 → 無 ee 群）──────────────────────────────
  {
    slug: "nccu",
    name: "國立政治大學",
    // 2027-01-01 https://www.nccu.edu.tw/index.php?Lang=zh-tw
    shortName: "政大",
    // 2027-01-01 https://www.nccu.edu.tw/p/403-1000-122.php?Lang=zh-tw
    admissionsUrl: "https://www.nccu.edu.tw/p/403-1000-122.php?Lang=zh-tw",
    departments: [
      // 2027-01-01 https://www.cs.nccu.edu.tw/csnccu/web/enrollment/enrollment_in.jsp?dm_no=DM1555054693539&np_no=NP1793242971484
      { slug: "cs", name: "資訊工程學系", track: "cs" },
      { slug: "mis", name: "資訊管理學系", track: "info-mgmt" },
      // 商學院 + 數理（招生情報涵蓋；track 取最近的既有分類）。
      { slug: "math", name: "應用數學系", track: "math" },
      { slug: "ib", name: "國際經營與貿易學系", track: "intl-business" },
      { slug: "banking", name: "金融學系", track: "finance" },
      { slug: "finance", name: "財務管理學系", track: "finance" },
      { slug: "accounting", name: "會計學系", track: "business-admin" },
      { slug: "stat", name: "統計學系", track: "stat" },
      // 2027-01-01 https://mecas.nccu.edu.tw/upload/48/doc/43671/116%E7%A2%A9%E7%8F%AD%E7%B0%A1%E7%AB%A0.pdf#page=75
      { slug: "mba", name: "企業管理研究所（MBA 學位學程）", track: "business-admin" },
      { slug: "rmi", name: "風險管理與保險學系", track: "finance" },
      { slug: "tiipm", name: "科技管理與智慧財產研究所", track: "ind-mgmt" },
      // 文學院（招生情報 + 考科軸全涵蓋，見 admissions/2026/nccu/departments.yml）。
      { slug: "zh-lit", name: "中國文學系", track: "zh-lit" },
      { slug: "history", name: "歷史學系", track: "history" },
      { slug: "philosophy", name: "哲學系", track: "philosophy" },
      { slug: "lis", name: "圖書資訊與檔案學研究所", track: "lis" },
      { slug: "religion", name: "宗教研究所", track: "religion" },
      { slug: "tw-history", name: "台灣史研究所", track: "tw-history" },
      { slug: "tw-lit", name: "台灣文學研究所", track: "tw-lit" },
      { slug: "tcsl", name: "華語文教學碩士學位學程", track: "zh-lang" },
    ],
  },
  // ── 四中（中央／中山／中興／中正）──────────────────────────
  {
    slug: "ncu",
    name: "國立中央大學",
    // 2027-01-01 https://www.ncu.edu.tw/
    shortName: "中大",
    // 2027-01-01 https://admission.ncu.edu.tw/p/412-1024-2360.php
    admissionsUrl: "https://admission.ncu.edu.tw/p/412-1024-2360.php",
    departments: [
      { slug: "csie", name: "資訊工程學系", track: "cs" },
      { slug: "ee", name: "電機工程學系", track: "ee" },
      { slug: "comm", name: "通訊工程學系", track: "ee" },
      // 台聯大聯招電機類(代碼300) 302/303 兩班組共用系名; track 借用 ee(已含 ds/algo/engmath)。
      { slug: "biomed", name: "生醫科學與工程學系", track: "ee" },
      { slug: "im", name: "資訊管理學系", track: "info-mgmt" },
      // 管理學院 (師資軸擴充; 考科軸暫未涵蓋)
      { slug: "ba", name: "企業管理學系", track: "business-admin" },
      { slug: "finance", name: "財務金融學系", track: "finance" },
      { slug: "accounting", name: "會計研究所", track: "business-admin" },
      { slug: "econ", name: "經濟學系", track: "econ" },
      { slug: "hr", name: "人力資源管理研究所", track: "business-admin" },
    ],
  },
  {
    slug: "nsysu",
    name: "國立中山大學",
    // 2027-01-01 https://www.nsysu.edu.tw/index.php?Lang=zh-tw
    shortName: "中山",
    // 2027-01-01 https://exam-oaa.nsysu.edu.tw/p/412-1065-2039.php?Lang=zh-tw
    admissionsUrl: "https://exam-oaa.nsysu.edu.tw/p/412-1065-2039.php?Lang=zh-tw",
    departments: [
      { slug: "cse", name: "資訊工程學系", track: "cs" }, // 官方英文 Computer Science and Engineering
      { slug: "ee", name: "電機工程學系", track: "ee" },
      { slug: "comm", name: "通訊工程研究所", track: "ee" },
      { slug: "photonics", name: "光電工程學系", track: "ee" },
      { slug: "im", name: "資訊管理學系", track: "info-mgmt" },
      { slug: "bm", name: "企業管理學系", track: "business-admin" }, // 官方英文 Business Management
      // 管理學院 (師資軸擴充; 考科軸暫未涵蓋)
      { slug: "finance", name: "財務管理學系", track: "finance" },
      { slug: "hr", name: "人力資源管理研究所", track: "business-admin" },
      { slug: "pam", name: "公共事務管理研究所", track: "business-admin" }, // 就近歸類
      { slug: "mcm", name: "行銷傳播管理研究所", track: "business-admin" },
    ],
  },
  {
    slug: "nchu",
    name: "國立中興大學",
    // 2027-01-01 https://www.nchu.edu.tw/
    shortName: "興大",
    // 2027-01-01 https://recruit.nchu.edu.tw/grade-exam/master/index-master.aspx?examc=B
    admissionsUrl: "https://recruit.nchu.edu.tw/grade-exam/master/index-master.aspx?examc=B",
    departments: [
      { slug: "cse", name: "資訊工程學系", track: "cs" }, // 官方英文 Computer Science and Engineering
      { slug: "ee", name: "電機工程學系", track: "ee" },
      { slug: "comm", name: "通訊工程研究所", track: "ee" },
      { slug: "photonics", name: "光電工程研究所", track: "ee" },
      { slug: "im", name: "資訊管理學系", track: "info-mgmt" },
      // 管理學院 (師資軸擴充; 考科軸暫未涵蓋)
      { slug: "ba", name: "企業管理學系", track: "business-admin" },
      { slug: "finance", name: "財務金融學系", track: "finance" },
      { slug: "accounting", name: "會計學系", track: "business-admin" },
      { slug: "marketing", name: "行銷學系", track: "business-admin" },
      { slug: "tm", name: "科技管理研究所", track: "ind-mgmt" },
    ],
  },
  {
    slug: "ccu",
    name: "國立中正大學",
    // 2027-01-01 https://www.ccu.edu.tw/
    shortName: "中正",
    // 2027-01-01 https://exams.ccu.edu.tw/p/403-1032-2821.php?Lang=zh-tw
    admissionsUrl: "https://exams.ccu.edu.tw/p/403-1032-2821.php?Lang=zh-tw",
    departments: [
      { slug: "csie", name: "資訊工程學系", track: "cs" },
      { slug: "ee", name: "電機工程學系", track: "ee" },
      { slug: "comm", name: "通訊工程學系", track: "ee" },
      { slug: "im", name: "資訊管理學系", track: "info-mgmt" },
      // 管理學院 (師資軸擴充; 考科軸暫未涵蓋)
      { slug: "ba", name: "企業管理學系", track: "business-admin" },
      { slug: "finance", name: "財務金融學系", track: "finance" },
      { slug: "ait", name: "會計與資訊科技學系", track: "business-admin" }, // 官方英文 Accounting and Information Technology
      { slug: "econ", name: "經濟學系", track: "econ" },
    ],
  },
  // ── 既有（保留，待後續比照擴充）────────────────────────────
  {
    slug: "ntust",
    name: "國立臺灣科技大學",
    // 2027-01-01 https://www.ntust.edu.tw/index.php?Lang=zh-tw
    shortName: "臺科大",
    // 2027-01-01 https://www.admission.ntust.edu.tw/p/412-1052-8736.php?Lang=zh-tw
    admissionsUrl: "https://www.admission.ntust.edu.tw/p/412-1052-8736.php?Lang=zh-tw",
    departments: [{ slug: "csie", name: "資訊工程系", track: "cs" }],
  },
  {
    slug: "ntnu",
    name: "國立臺灣師範大學",
    // 2027-01-01 https://www.ntnu.edu.tw/
    shortName: "臺師大",
    // 2027-01-01 https://enroll.itc.ntnu.edu.tw/Enroll/MsEntry
    admissionsUrl: "https://enroll.itc.ntnu.edu.tw/Enroll/MsEntry",
    departments: [{ slug: "csie", name: "資訊工程學系", track: "cs" }],
  },
];

export interface SchoolsSeedResult {
  schools: number;
  departments: number;
}

// Idempotent upsert of schools → departments. Each department links to its track
// via the trackIdBySlug map produced by seedTaxonomy (run taxonomy first).
export async function seedSchools(
  prisma: PrismaClient,
  trackIdBySlug: Map<string, string>,
): Promise<SchoolsSeedResult> {
  let departmentCount = 0;

  // Array order is shared with the offline coverage reports.
  for (const [index, school] of SCHOOLS.entries()) {
    const { slug, name, shortName, admissionsUrl } = school;
    const data = { name, shortName, admissionsUrl, displayOrder: index };
    const row = await prisma.school.upsert({
      where: { slug },
      update: data,
      create: { slug, ...data },
    });
    for (const dept of school.departments) {
      const trackId = trackIdBySlug.get(dept.track);
      if (!trackId) throw new Error(`unknown track slug: ${dept.track}`);
      await prisma.department.upsert({
        where: { schoolId_slug: { schoolId: row.id, slug: dept.slug } },
        update: { name: dept.name, trackId },
        create: { schoolId: row.id, slug: dept.slug, name: dept.name, trackId },
      });
      departmentCount++;
    }
  }

  return { schools: SCHOOLS.length, departments: departmentCount };
}
