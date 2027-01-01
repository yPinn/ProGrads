import assert from "node:assert/strict";
import { test } from "node:test";
import { draft, indexRows, papers, registrationDiff } from "./nccu.js";
import { readSeedSchools } from "./seed-schools.js";

const dept = readSeedSchools().find((s) => s.slug === "nccu")!.depts[0]!;
const head = (id: string, quota: string, name = "晨組") =>
  "系所別" +
  dept.name +
  "招生名額" +
  quota +
  "代碼" +
  id +
  "組別" +
  name +
  "身分別一般生特定報考資格";
const end = "總成績同分參酌順序(1)面試成績(2)星圖學成績其他規定放榜梯次第二梯次";
const page =
  head("9011", "3名") +
  "考試項目(佔分比例)筆試(40%)科目名稱加重計分一、星圖學面試(60%)【面試日期】120年3月2日下午1時30分" +
  end;
const index = (route: string, count: number, range: string, footer: number) =>
  route +
  "各系所招生名額及頁碼索引總計招收" +
  count +
  "名簡章頁碼" +
  dept.name +
  count +
  "二" +
  range +
  footer;
const sample = [
  "120學年度",
  index("考試入學", 3, "4", 2),
  index("新住民入學", 1, "5", 3),
  page,
  head("9019", "(外加名額)1名") + end,
  "筆試科目及考試時間表預備鈴9011晨組一般生星圖學6",
];

test("indexes both routes, retains physical pages and checks paper names in both directions", () => {
  const { yaml, report } = draft(2031, sample, ["120學年度\n9011\n"]);
  const g = yaml.depts[0]!.groups[0]!;
  assert.equal(yaml.depts[0]!.groups.length, 1);
  assert.equal(g.quota, 3);
  assert.deepEqual(g.exam, { written: 40, interview: 60 });
  assert.equal(g.papers![0]!.weight, 40);
  assert.deepEqual(g.tiebreak, ["面試", "星圖學"]);
  assert.equal(g.interview_at, "2031-03-02T13:30:00+08:00");
  assert.match(report, /4 \| 9011/);
  assert.match(report, /5 \| 9019/);
  assert.match(report, /無唯一科目 slug/);
  for (const replacement of ["月相", "星圖學月相"]) {
    const result = draft(
      2031,
      sample.map((s, i) => (i === 5 ? s.replace("星圖學", replacement) : s)),
    );
    assert.equal(result.yaml.depts[0]!.groups[0]!.papers, undefined);
    assert.match(result.report, /p.4 9011 附錄/);
  }
});

test("counts pooled quotas once and stops on incomplete or contradictory indexes", () => {
  const pool = [
    ...sample.slice(0, 1),
    index("考試入學", 4, "4-5", 2),
    index("新住民入學", 1, "6", 3),
    head("9011", "二組共4名") + end,
    head("9012", "二組共4名") + end,
    sample[4]!,
  ];
  assert.equal(indexRows(pool, []).rows.length, 3);
  assert.throws(() => indexRows([...pool, head("9013", "1名") + end], []), /outside index/);
  for (const quota of ["2", "?"]) {
    const result = draft(
      2031,
      sample.map((s) => s.replace("3名代碼", quota + "名代碼")),
    );
    assert.equal(result.yaml.depts.length, 0);
    assert.match(result.report, /4 \| 9011 .*名額待核對/);
  }
  assert.throws(
    () =>
      indexRows(
        sample.map((s) => s.replace("9019", "9011")),
        [],
      ),
    /Duplicate/,
  );
});

test("reuses verified identities only, never prior quotas, scores or changed groups", () => {
  const previous = draft(2031, sample).yaml;
  const prior = previous.depts[0]!.groups[0]!;
  prior.code = "stable";
  prior.quota = 99;
  prior.exam = { review: 100 };
  const run = (name: string) =>
    draft(2031, sample, undefined, {
      yaml: { ...previous, year: 2030 },
      pages: ["119學年度", page.replace("晨組", name)],
    });
  const same = run("晨組");
  assert.equal(same.yaml.depts[0]!.groups[0]!.code, "stable");
  assert.equal(same.yaml.depts[0]!.groups[0]!.quota, 3);
  assert.equal(same.yaml.depts[0]!.groups[0]!.exam!.written, 40);
  assert.match(same.report, /code=stable/);
  assert.notEqual(run("夜組").yaml.depts[0]!.groups[0]!.code, "stable");
});

test("keeps elective choices together and rejects missing choices or inconsistent weights", () => {
  const issues: string[] = [];
  const parse = (s: string, w: number) => papers(s, "9011", w, (x) => issues.push(x));
  const choice = "一、星圖學10%二、選考科目及代碼(二選一)30%1.雲圖學(9011A)2.雨圖學(9011B)";
  assert.deepEqual(
    parse(choice, 40)?.map((p) => p.weight),
    [10, 30],
  );
  assert.equal(parse(choice.replace("9011B", "9012B"), 40), undefined);
  assert.equal(parse(choice.replace("二、", "三、"), 40), undefined);
  assert.deepEqual(
    parse(choice, 50)?.map((p) => p.weight),
    [undefined, undefined],
  );
  assert.equal(parse("一、星圖學二、雨圖學50%", 100)?.[1]?.weight, undefined);
  assert.ok(issues.some((x) => x.includes("加重計分")));
  assert.ok(issues.some((x) => x.includes("單科比重")));
});

test("reconciles registration in both directions and rejects duplicate codes", () => {
  assert.deepEqual(registrationDiff(["9011", "9012"], ["9011\n9013"]), {
    missing: ["9012"],
    extra: ["9013"],
    count: 2,
  });
  assert.throws(() => registrationDiff([], ["9011\n9011"]), /duplicate/);
});
