import assert from "node:assert/strict";
import { DepartmentsYml } from "@prograds/shared";
import { readSeedSchools } from "./seed-schools.js";
import { readSeedSubjects } from "./seed-subjects.js";

type Dept = DepartmentsYml["depts"][number];
type Group = Dept["groups"][number];
type Paper = NonNullable<Group["papers"]>[number];
const compact = (s: string) => s.normalize("NFKC").replace(/\s+/g, "");
const currentName = (s: string) => s.replace(/\(原[^()]+\)$/, "");
const depts = readSeedSchools().find((s) => s.slug === "nccu")!.depts;
const subjects = readSeedSubjects();
const batch = (s: string) => (s === "一" ? 1 : 2);

function header(text: string, page: number) {
  const m = text.match(
    /系所別(.{1,45}?)招生名額(.{0,45}?)代碼(\d{4})組別(.{0,45}?)身分別(一般生|在職生|)特定報考資格/,
  );
  const result = text.match(/放榜梯次第([一二])梯次/);
  if (!m || !result || [...text.matchAll(/代碼\d{4}組別/g)].length !== 1) return;
  const [, dept, quota, code, name, applicant] = m;
  return {
    page,
    text,
    dept: dept!,
    quota: quota!,
    number: Number(
      quota!.match(/^(?:[一二三四五六七八九十]+組共|\(外加名額\))?(\d+)名(?:\(內含[^)]+\))?$/)?.[1],
    ),
    code: code!,
    name: name!,
    applicant: applicant!,
    result: batch(result[1]!),
  };
}
type Row = NonNullable<ReturnType<typeof header>>;

export function indexRows(pages: string[], notices: string[]) {
  const rows: (Row & { additional: boolean; indexName: string; conflict: boolean })[] = [];
  const totals: string[] = [];
  const covered = new Set<number>();
  for (const additional of [false, true]) {
    const matches = pages.filter((t) =>
      t.includes((additional ? "新住民入學" : "考試入學") + "各系所招生名額及頁碼索引"),
    );
    assert(matches.length === 1, "Expected one quota index per admission route");
    const index = matches[0]!;
    const total = Number(index.match(/總計招收(\d+)名/)?.[1]);
    const sourcePage = pages.indexOf(index) + 1;
    const body = index.replace(/.*簡章頁碼/, "").replace(new RegExp(sourcePage + "$"), "");
    let sum = 0;
    for (const m of body.matchAll(/([^\d]+?)(\d+)(一、二|一|二)(\d+)(?:-(\d+))?/g)) {
      const first = Number(m[4]),
        last = Number(m[5] ?? first);
      assert(first <= last, "Invalid page range on p." + sourcePage);
      const range: Row[] = [];
      for (let page = first; page <= last; page++) {
        const row = header(pages[page - 1] ?? "", page);
        assert(
          row && !covered.has(page),
          "Check group header or overlapping index on PDF p." + page,
        );
        covered.add(page);
        assert(m[3]!.includes(row.result === 1 ? "一" : "二"), "Batch conflict on p." + page);
        if (!row.dept.startsWith(m[1]!))
          notices.push("p." + page + " 索引「" + m[1] + "」與分則「" + row.dept + "」名稱不同");
        range.push(row);
      }
      // A total mismatch cannot identify which one of several groups is wrong.
      const count = range.reduce(
        (sum, r, i) => sum + (i && r.quota.includes("組共") ? 0 : r.number),
        0,
      );
      const conflict =
        count !== Number(m[2]) ||
        range.some(
          (r) => !(r.number > 0) || (r.quota.includes("組共") && r.quota !== range[0]!.quota),
        );
      if (conflict)
        notices.push(
          "p." + first + "–" + last + " 分則名額不明或不符索引 " + m[2] + " 名，整個範圍另列",
        );
      for (const row of range) rows.push({ ...row, additional, indexName: m[1]!, conflict });
      sum += Number(m[2]);
    }
    assert(sum === total && sum > 0, "Incomplete quota index p." + sourcePage);
    totals.push(
      "p." +
        sourcePage +
        " " +
        (additional ? "新住民外加" : "考試入學") +
        " " +
        rows.filter((x) => x.additional === additional).length +
        " 組，" +
        sum +
        " 名",
    );
  }
  for (const [i, t] of pages.entries()) {
    assert(!/代碼\d{4}組別/.test(t) || covered.has(i + 1), "Group outside index p." + (i + 1));
  }
  assert(new Set(rows.map((r) => r.code)).size === rows.length, "Duplicate admission code");
  return { rows: rows.sort((a, b) => a.page - b.page), totals };
}

export function registrationDiff(rows: string[], pages: string[]) {
  const codes = pages.flatMap((t) =>
    [...t.normalize("NFKC").matchAll(/^\s*(\d{4})\s*$/gm)].map((m) => m[1]!),
  );
  assert(
    codes.length && codes.length === new Set(codes).size,
    "Missing or duplicate registration codes",
  );
  return {
    missing: rows.filter((c) => !codes.includes(c)),
    extra: codes.filter((c) => !rows.includes(c)),
    count: codes.length,
  };
}

function subject(name: string) {
  const key = name.replace(/[AB]$/, "");
  const hits = subjects.filter((s) => compact(s.name) === key);
  return hits.length === 1 ? hits[0]!.slug : undefined;
}

export function papers(block: string, code: string, written: number, issue: (s: string) => void) {
  // The right-hand bonus column follows all titles in the text layer.
  const bonus = block.match(/(?:\d+%)+$/)?.[0];
  if (written === 100 && bonus) {
    issue("加重計分 " + bonus + "，須看原表定位，未當作總分占比");
    block = block.slice(0, -bonus.length);
  }
  const ordinals = [...block.matchAll(/([一二三四五六七八九十])、/g)];
  if (ordinals.some((m, i) => m[1] !== "一二三四五六七八九十"[i])) {
    issue("科目序號不連續");
    return;
  }
  const parts = block.split(/[一二三四五六七八九十]、/).filter(Boolean);
  const result: Paper[] = [];
  for (const part of parts) {
    const choice = part.match(/^選考科目及代碼\(([二三四])選一\)(?:(\d+)%)?(.+)$/);
    let paper: Paper;
    let names: string[];
    if (choice) {
      const options = [...choice[3]!.matchAll(/\d+\.([^\d()]+)\((\d{4}[A-Z])\)/g)];
      if (
        options.length !== "一二三四".indexOf(choice[1]!) + 1 ||
        options.some((o, i) => !o[0].startsWith(i + 1 + ".") || o[2] !== code + "ABCD"[i]) ||
        options.map((o) => o[0]).join("") !== choice[3]
      ) {
        issue("選考項目或代碼不完整");
        return;
      }
      names = options.map((o) => o[1]!);
      paper = {
        name: names.join("或"),
        note: choice[1] + "選一，" + options.map((o) => o[2] + " " + o[1]).join("、"),
      };
      if (choice[2]) paper.weight = Number(choice[2]);
    } else {
      const m = part.match(/^([^%()\d]+)(?:\(([^()]+)\))?(?:(\d+)%)?$/);
      if (!m || part.includes("選考") || /[?？�]/.test(part)) {
        issue("科目格式不明，未列筆試明細");
        return;
      }
      paper = { name: m[1]! };
      if (m[2]) paper.note = m[2];
      if (m[3]) paper.weight = Number(m[3]);
      names = [paper.name];
      if (!subject(paper.name)) {
        const tokens = (m[2] ?? paper.name)
          .replace(/^含/, "")
          .replace(/\d+%/g, "")
          .split(/[及、]/);
        if (tokens.length > 1 && tokens.every(subject)) names = tokens;
      }
    }
    paper.subjects = names.map(subject).filter((s): s is string => !!s);
    for (const n of names) if (!subject(n)) issue("無唯一科目 slug：" + n);
    result.push(paper);
  }
  if (!result.length) {
    issue("筆試科目空白");
    return;
  }
  if (result.length === 1 && result[0]!.weight === undefined) result[0]!.weight = written;
  if (
    (written !== 100 || result.some((p) => p.weight !== undefined)) &&
    (!result.every((p) => p.weight !== undefined) ||
      result.reduce((s, p) => s + (p.weight ?? 0), 0) !== written)
  ) {
    issue("單科比重無法與筆試占比核對");
    for (const p of result) delete p.weight;
  }
  return result;
}

function interview(text: string, year: number) {
  const m = text.match(
    /【面試日期】(\d+)年(\d+)月(\d+)日(?:\(星期.\))?(?:(上午|下午)(\d+)(?:時(?:(\d+)分)?|:(\d{2})))?/,
  );
  if (!m || Number(m[1]) + 1911 !== year) return;
  const date = year + "-" + m[2]!.padStart(2, "0") + "-" + m[3]!.padStart(2, "0");
  if (!m[5]) return date;
  if (Number(m[5]) < 1 || Number(m[5]) > 12 || Number(m[6] ?? m[7] ?? 0) > 59) return;
  const h = (Number(m[5]) % 12) + (m[4] === "下午" ? 12 : 0);
  return (
    date +
    "T" +
    String(h).padStart(2, "0") +
    ":" +
    (m[6] ?? m[7] ?? "00").padStart(2, "0") +
    ":00+08:00"
  );
}

function details(row: Row, year: number, issue: (s: string) => void): Group {
  const { text, code, applicant } = row;
  const name = currentName(row.name);
  const letters = ["甲組", "乙組", "丙組"];
  const g: Group = {
    code: letters.includes(name)
      ? "abc"[letters.indexOf(name)]!
      : name || applicant === "在職生"
        ? "g" + code
        : "",
    admission_code: code,
    applicant_type: applicant,
    quota: row.number,
    result_batch: row.result,
  };
  if (name) g.name = name;
  const exam: NonNullable<Group["exam"]> = {};
  const section = text.split("考試項目(佔分比例)")[1]?.split("總成績同分參酌順序")[0] ?? "";
  for (const [label, method] of [
    ["筆試", "written"],
    ["資料審查", "review"],
    ["面試", "interview"],
  ] as const) {
    const hits = [...section.matchAll(new RegExp(label + "\\((\\d+)%\\)", "g"))];
    if (hits.length > 1) {
      issue("重複的考試項目占比");
      return g;
    }
    if (hits.length === 1) exam[method] = Number(hits[0]![1]);
  }
  if (Object.values(exam).reduce((a, b) => a + b, 0) !== 100) {
    issue("考試項目占比無法合計為 100");
    return g;
  }
  g.methods = Object.keys(exam) as Group["methods"];
  g.exam = exam;
  if (exam.interview) {
    g.interview_at = interview(text, year);
    if (!g.interview_at) issue("面試日期待確認");
  }
  if (exam.written) {
    const raw = section.match(/科目名稱加重計分(.+?)(?=資料審查\(\d+%\)|面試\(\d+%\)|$)/)?.[1];
    if (raw) g.papers = papers(raw, code, exam.written, issue);
    else issue("找不到筆試科目表");
  }
  const tie = text.match(/總成績同分參酌順序(.+?)其他規定/)?.[1];
  if (tie)
    g.tiebreak = tie
      .split(/\(\d+\)/)
      .filter(Boolean)
      .map((x) => x.replace(/成績$/, ""));
  else issue("同分參酌欄待查");
  return g;
}

type Previous = { yaml: DepartmentsYml; pages: string[] };
function sameName(now: string, old: string) {
  return currentName(now) === currentName(old) || now.endsWith("(原" + currentName(old) + ")");
}
function reuse(
  row: Row,
  dept: string,
  g: Group,
  yaml: DepartmentsYml,
  headers: (Row | undefined)[],
) {
  const oldRows = headers.filter((r) => r?.code === row.code);
  const old = oldRows[0];
  const groups = yaml.depts
    .filter((d) => d.dept === dept)
    .flatMap((d) => d.groups)
    .filter((x) => x.admission_code === row.code);
  const prior = groups[0];
  if (
    !old ||
    oldRows.length !== 1 ||
    !prior ||
    groups.length !== 1 ||
    !sameName(row.dept, old.dept) ||
    !sameName(row.name, old.name) ||
    row.applicant !== old.applicant
  )
    return [];
  if (prior.applicant_type && compact(prior.applicant_type) !== old.applicant) return [];
  if (prior.name && compact(prior.name) !== (old.name || old.applicant)) return [];
  g.code = prior.code;
  const used = ["code=" + (g.code || '""')];
  for (const p of g.papers ?? []) {
    const found = prior.papers?.filter((x) => compact(x.name) === compact(p.name));
    const slugs = found?.[0]?.subjects;
    if (
      found?.length !== 1 ||
      !slugs?.length ||
      !slugs.every((s) => subjects.some((x) => x.slug === s))
    )
      continue;
    if (
      p.subjects?.length &&
      (p.subjects.length !== slugs.length || !p.subjects.every((s) => slugs.includes(s)))
    )
      continue;
    p.subjects = slugs;
    used.push(p.name + "=" + slugs.join("+"));
  }
  return used;
}

export function draft(
  year: number,
  raw: string[],
  registration?: string[],
  previous?: Previous,
  alias?: string,
) {
  const pages = raw.map(compact);
  assert(pages[0]?.includes(String(year - 1911) + "學年度"), "Cover year mismatch");
  const notices: string[] = [],
    issues: string[] = [],
    included: string[] = [],
    skipped: string[] = [];
  const { rows, totals } = indexRows(pages, notices);
  const exam = rows.filter((r) => !r.additional);
  const names = new Map(depts.map((d) => [compact(d.name), d.slug]));
  if (alias) {
    const [old, slug] = alias.split("=");
    assert(
      old && slug && depts.some((d) => d.slug === slug) && !names.has(compact(old)),
      "Invalid old name or slug",
    );
    names.set(compact(old), slug);
    notices.push("已人工確認舊名 " + alias);
  }
  if (previous)
    assert(
      previous.yaml.year === year - 1 &&
        previous.yaml.school === "nccu" &&
        compact(previous.pages[0] ?? "").includes(String(year - 1912) + "學年度"),
      "Previous year mismatch",
    );
  const priorHeaders = previous?.pages.map((t, i) => header(compact(t), i + 1)) ?? [];
  const timetable = pages
    .filter((t) => t.includes("筆試科目及考試時間表") && t.includes("預備鈴"))
    .map((t) => t.replace(/\d+$/, ""))
    .join("|");
  const yaml: DepartmentsYml = { school: "nccu", year, depts: [] };
  for (const r of rows) {
    const slug = names.get(currentName(r.dept));
    const info = [
      r.page,
      r.code,
      r.dept,
      r.name || "無分組",
      r.applicant || (r.additional ? "新住民" : "待核對"),
      r.quota,
    ].join(" | ");
    const mismatch = !r.dept.startsWith(r.indexName) || /[?？�]/.test(r.name);
    if (
      !slug ||
      r.additional ||
      r.conflict ||
      r.quota.includes("組共") ||
      !r.applicant ||
      mismatch
    ) {
      skipped.push(
        "| " +
          info +
          " | " +
          (r.conflict
            ? "名額待核對"
            : r.additional
              ? "新住民另列"
              : !slug
                ? "未列入 seed"
                : mismatch
                  ? "系所或組名待核對"
                  : "待核對身分或共用名額") +
          " |",
      );
      if (slug && !r.additional) issues.push("p." + r.page + " " + r.code + " 組別或名額不明");
      continue;
    }
    const url = r.text.match(/網址:(https?:\/\/[\w.-]+\.edu\.tw\/?)\d+$/)?.[1];
    let d = yaml.depts.find((d) => d.dept === slug);
    if (!d) {
      d = { dept: slug, source_url: url, groups: [] };
      yaml.depts.push(d);
    }
    if (d.source_url !== url) {
      delete d.source_url;
      issues.push("p." + r.page + " 系所網址不一致");
    }
    const problems: string[] = [];
    const g = details(r, year, (s) => problems.push(s));
    const start = timetable.indexOf(r.code);
    const listed = start < 0 ? "" : timetable.slice(start + 4).split(/\d{4}|[|◎]/)[0]!;
    // A timetable can list the papers in a different order from the group page.
    let rest = listed.split(r.applicant)[1];
    const titles = g.papers?.flatMap((p) => p.name.split("或")) ?? [];
    for (const title of titles.sort((a, b) => b.length - a.length)) {
      if (!rest?.includes(title)) {
        rest = undefined;
        break;
      }
      rest = rest.replace(title, "");
    }
    if (g.papers && rest !== "") {
      problems.push("附錄筆試科目與分則不符，未列筆試明細");
      delete g.papers;
    }
    if (!g.exam?.written && listed) problems.push("附錄列有筆試，請查分則");
    const used = previous ? reuse(r, slug, g, previous.yaml, priorHeaders) : [];
    if (previous && !used.length) problems.push("無可確認的前一年識別，請核對組別短碼");
    for (const problem of problems) {
      if (
        problem.startsWith("無唯一科目 slug：") &&
        g.papers?.some((p) => p.name === problem.split("：")[1] && p.subjects?.length)
      )
        continue;
      issues.push("p." + r.page + " " + r.code + " " + problem);
    }
    assert(!d.groups.some((x) => x.code === g.code), "Duplicate group key p." + r.page);
    d.groups.push(g);
    included.push("| " + info + " | " + slug + " | " + (used.join("、") || "無") + " |");
  }
  for (const d of depts)
    if (!yaml.depts.some((x) => x.dept === d.slug)) issues.push("未找到已登記系所 " + d.slug);
  const lines = [
    "# 政大 " + year + " 招生分則核對",
    "",
    "共 " + pages.length + " 頁。以下均為 PDF 實體頁碼。",
    "",
    ...totals.map((t) => "- " + t),
    "- 草稿 " +
      yaml.depts.length +
      " 系所、" +
      included.length +
      " 組，另列 " +
      skipped.length +
      " 組。",
  ];
  if (registration) {
    assert(
      compact(registration[0]!).includes(String(year - 1911) + "學年度"),
      "Registration year mismatch",
    );
    const diff = registrationDiff(
      exam.map((r) => r.code),
      registration,
    );
    lines.push(
      "- 報名統計 " +
        diff.count +
        " 碼。簡章獨有 " +
        (diff.missing.join("、") || "無") +
        "，統計獨有 " +
        (diff.extra.join("、") || "無") +
        "。",
    );
    for (const id of diff.extra) issues.push("統計獨有 " + id);
    for (const id of diff.missing)
      issues.push("p." + exam.find((r) => r.code === id)!.page + " " + id + " 未見於報名統計");
  } else notices.push("未提供報名統計，未做代碼交叉核對");
  const head = "| 頁 | 代碼 | 系所 | 組別 | 身分 | 名額 | ";
  const divider = "| --- | --- | --- | --- | --- | --- | --- |";
  lines.push(
    "",
    "## 核對事項",
    "",
    ...[...notices, ...issues].map((x) => "- " + x),
    "",
    "## 收錄組別",
    "",
    head + "系所鍵 | 沿用前一年識別 |",
    divider + " --- |",
    ...included,
    "",
    "## 另列組別",
    "",
    head + "原因 |",
    divider,
    ...skipped,
    "",
  );
  return { yaml: DepartmentsYml.parse(yaml), report: lines.join("\n"), issues };
}
