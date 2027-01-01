// Parse "## 選項" section into labelled choices.
// Expects lines like `- (A) option text` (half or full-width parens, case-insensitive label).
export function parseChoices(section: string): Array<{ label: string; contentMd: string }> {
  const result: Array<{ label: string; contentMd: string }> = [];
  for (const line of section.split(/\r?\n/)) {
    const m = /^\s*-\s*[（(]([A-Za-z])[）)]\s*(.*)$/.exec(line);
    if (m) {
      result.push({ label: m[1]!.toUpperCase(), contentMd: m[2]! });
    } else {
      const previous = result.at(-1);
      if (previous) previous.contentMd += "\n" + line;
      else if (line.trim()) return [];
    }
  }
  for (const choice of result) choice.contentMd = choice.contentMd.trim();
  return result;
}

// Parse "## 答案" section into an array of correct labels (handles single "B" or multi "A,C").
export function parseAnswer(section: string): string[] {
  return section
    .trim()
    .split(/[,，\s]+/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

export function parseSections(md: string, errors: string[] = []): Map<string, string> {
  const sections = new Map<string, string>();
  let current: string | null = null;
  let fence: string | undefined;
  let buf: string[] = [];

  const flush = (): void => {
    if (current !== null) sections.set(current, buf.join("\n").trim());
    buf = [];
  };

  for (const line of md.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (marker?.[1]?.startsWith(fence) && !marker[2]?.trim()) fence = undefined;
    } else if (marker && !(marker[1]!.startsWith("`") && marker[2]!.includes("`"))) {
      fence = marker[1];
    }
    const m = !fence && /^ {0,3}##(?:[ \t]+(.*?))?[ \t]*$/.exec(line);
    if (m) {
      flush();
      current = m[1] ?? "";
      if (sections.has(current)) errors.push('duplicate heading "## ' + current + '"');
    } else if (current !== null) {
      buf.push(line);
    }
  }
  flush();
  return sections;
}

const headings = new Set(["題組篇章", "題目", "選項", "答案", "標準解答", "知識點延伸"]);

export function parseQuestionBody(md: string, isChoice: boolean) {
  const errors: string[] = [];
  const sections = parseSections(md, errors);
  for (const h of sections.keys()) {
    if (!headings.has(h) || (!isChoice && (h === "選項" || h === "答案"))) {
      errors.push('unread heading "## ' + h + '"');
    }
  }
  const questionMd = sections.get("題目") ?? "";
  if (!questionMd) errors.push('missing or empty "## 題目"');
  const options = sections.get("選項") ?? "";
  const answer = sections.get("答案") ?? "";
  const choices = parseChoices(options);
  // "無" states that no choice is right; only a flagged question may say so (see validate/questions.ts).
  const noCorrectChoice = isChoice && answer === "無";
  const correctLabels = noCorrectChoice ? [] : parseAnswer(answer);
  if (isChoice) {
    if (!choices.length || choices.some((choice) => !choice.contentMd))
      errors.push('missing or invalid "## 選項"');
    if (
      !noCorrectChoice &&
      (!correctLabels.length || correctLabels.some((label) => !/^[A-Z]$/.test(label)))
    )
      errors.push('missing or invalid "## 答案"');
    const labels = new Set(choices.map((c) => c.label));
    if (labels.size !== choices.length) errors.push("duplicate choice label");
    for (const label of correctLabels) {
      if (!labels.has(label)) errors.push("answer not in choices: " + label);
    }
  }
  return {
    errors,
    questionMd,
    choices,
    correctLabels,
    noCorrectChoice,
    standardAnswer: sections.get("標準解答") ?? "",
    passage: sections.get("題組篇章"),
    knowledgeExtension: sections.get("知識點延伸"),
  };
}
