<script setup lang="ts">
// Colour-token + base-component gallery for /styleguide. No theme logic here — renders in the
// active colour mode, so the nav theme switch flips every swatch/component. Zones: Colors →
// Typography → Buttons → Icons → Badges → Forms → Feedback → States → Overlays → Surfaces →
// Navigation → Prose.
import { ref } from "vue";
import { icons } from "~/utils/icons";
import type { BadgeIntent } from "~/utils/badge-intents";
import { ADMISSION_PHASE_LABELS, ADMISSION_PHASE_ORDER } from "~/utils/admission-labels";
import type { ButtonIntent, ButtonSize } from "~/utils/button-intents";

// Colour tokens as swatches — the palette source of truth (semantic.css). Classes are literal so
// Tailwind's scanner emits them. Each <TokenSwatch> reads its own resolved hex from the DOM, so the
// values shown are live per theme.
const surfaceSwatches = [
  { name: "default", chip: "bg-default", desc: "頁面底色" },
  { name: "muted", chip: "bg-muted", desc: "次階填色 · 輸入/表格" },
  { name: "elevated", chip: "bg-elevated", desc: "抬升 · code/hover" },
  { name: "accented", chip: "bg-accented", desc: "最深填色" },
  { name: "card", chip: "bg-(--surface-card)", desc: "卡片 · 亮浮白/暗抬升" },
  { name: "inverted", chip: "bg-inverted", desc: "反相墨底" },
];
// Brand roles — per-theme (from the painting scheme).
const brandSwatches = [
  { name: "primary", chip: "bg-(--ui-primary)", desc: "主色 · 行動/連結/焦點" },
  { name: "secondary", chip: "bg-(--ui-secondary)", desc: "輔色 · 暖金" },
];
// Status roles — FIXED highlighter markers (Zebra Mildliner); each pairs a marker (fill/icon) with
// a -ink text step. Swatch shows both the marker hex and the resolved -ink hex.
const statusSwatches = [
  {
    name: "success",
    chip: "bg-(--ui-success)",
    ink: "text-success-ink",
    desc: "成功/正確 · Mild Green",
  },
  { name: "warning", chip: "bg-(--ui-warning)", ink: "text-warning-ink", desc: "注意 · Mild Gold" },
  { name: "error", chip: "bg-(--ui-error)", ink: "text-error-ink", desc: "錯誤 · Mild Red" },
  { name: "info", chip: "bg-(--ui-info)", ink: "text-info-ink", desc: "提示 · Mild Blue" },
];
const borderSwatches = [
  { name: "default", chip: "border-default", desc: "一般邊框" },
  { name: "accented", chip: "border-accented", desc: "強調 · 卡片邊" },
];
const inkTiers = [
  { name: "text", chip: "text-default", desc: "主要內文" },
  { name: "toned", chip: "text-(--ui-text-toned)", desc: "加重" },
  { name: "muted", chip: "text-muted", desc: "次要" },
  { name: "dimmed", chip: "text-dimmed", desc: "最弱 · 僅頁底達 AA" },
];

// Colour-token families rendered as label-left rows: all share one left rail so every swatch group
// aligns, instead of wrapping raggedly in a half-column. The rail is a FIXED two-part label — bold
// short name + one concise note — so every row keeps the same rhythm (full rationale lives in the
// semantic.css / DESIGN.md comments, not repeated here). `read` picks which computed property each
// TokenSwatch samples (bg default; border for borders, text for the ink tiers). Ink lives here too —
// it is a colour token, so all colour families sit together above Typography.
const colorGroups: {
  name: string;
  note?: string;
  items: { name: string; chip: string; desc?: string; ink?: string }[];
  read?: "border" | "text";
}[] = [
  { name: "Brand 品牌色", note: "隨主題切換", items: brandSwatches },
  { name: "Surfaces 紙面階", note: "由淺到深，末為墨底", items: surfaceSwatches },
  { name: "Borders 邊框", note: "1px 描邊", items: borderSwatches, read: "border" },
  { name: "Status 狀態燈號", note: "固定不隨主題", items: statusSwatches },
  { name: "Ink 墨階", note: "文字強度 · 均達 AA", items: inkTiers, read: "text" },
];

const selectItems = [
  { label: "資訊聯招", value: "cs" },
  { label: "電機甲組", value: "ee" },
  { label: "光電所", value: "photonics" },
];
const selectVal = ref("cs");
const menuVal = ref("cs");
const menuVals = ref(["cs", "ee"]);
const modalOpen = ref(false);
const sheetOpen = ref(false);
const page = ref(2);

// Canonical button hierarchy (see utils/button-intents): callers pick an intent + size, never
// raw color/variant. This gallery is the visual source of truth for the migration.
const buttonIntents: ButtonIntent[] = ["primary", "secondary", "ghost", "danger", "link"];
const badgeIntents: BadgeIntent[] = ["tag", "meta", "count"];
const buttonSizes: ButtonSize[] = ["sm", "md", "lg"];
const iconEntries = Object.entries(icons) as [string, string][];
const toOptions = <T extends string>(values: readonly T[]) =>
  values.map((value) => ({ label: value, value }));
const demoSel = ref("列表");
const badgeColors = [
  "primary",
  "secondary",
  "success",
  "info",
  "warning",
  "error",
  "neutral",
] as const;
const alertColors = ["primary", "success", "warning", "error", "neutral"] as const;
const demoError = new Error("示範錯誤訊息");

// Live QueryState demo — the segmented control drives the four-state machine so the loading
// skeleton, ErrorState (with retry), empty copy, and data content can be eyeballed in place.
const demoStates = ["pending", "error", "empty", "data"] as const;
const demoState = ref<(typeof demoStates)[number]>("data");
</script>

<template>
  <!-- Two-band grid: Foundations (token layer) then Components (UI). Wide zones span both columns;
       compact zones pair two-across. Span order tiles gap-free without reordering, so the reading
       sequence stays system → UI. Bands are col-span-full hairline dividers. -->
  <div class="text-default grid grid-cols-1 gap-x-8 gap-y-section lg:grid-cols-2">
    <!-- ── Foundations · 系統層 ── colour + type tokens. Each family is a self-contained block (header +
         vertical list of row-swatches) flowed through a 2-column masonry: the browser packs blocks by
         height so both columns fill, reviving the original "use the full width" intent — but the
         row-swatches align regardless of column width, so there is no ragged half-column wrapping. -->
    <p class="col-span-full text-dimmed text-caption font-medium tracking-eyebrow uppercase">
      Foundations · 系統層
    </p>

    <div class="col-span-full columns-1 gap-8 lg:columns-2">
      <!-- Colour families (semantic.css tokens); each swatch is block-left / meta-right. -->
      <section v-for="g in colorGroups" :key="g.name" class="mb-6 break-inside-avoid">
        <div class="mb-2.5">
          <p class="text-muted text-caption font-medium tracking-eyebrow uppercase">{{ g.name }}</p>
          <p v-if="g.note" class="text-dimmed text-caption">{{ g.note }}</p>
        </div>
        <div class="space-y-2.5">
          <TokenSwatch v-for="s in g.items" :key="s.name" v-bind="s" :read="g.read" />
        </div>
      </section>

      <!-- Typography — packed into the same masonry so it fills the shorter column. -->
      <section class="mb-6 break-inside-avoid">
        <p class="text-muted text-caption font-medium tracking-eyebrow uppercase">Typography</p>
        <div class="mt-2.5 space-y-1.5">
          <p class="font-serif text-title-lg tracking-tight">標題 title-lg · 明體</p>
          <p class="font-serif text-title-sm tracking-tight">標題 title-sm · 明體</p>
          <p class="text-body">內文 body · Inter，研究所備考資訊平台。</p>
          <p class="text-muted text-small">說明 small · 次要文字（墨階見上方 Ink）。</p>
          <p class="text-caption">caption · 最小級（eyebrow / 標註）。</p>
          <p class="text-figure font-semibold tabular-nums">figure · 1/26、45 人、12.5%</p>
          <p class="text-board">board · 黑板題幹</p>
          <p class="text-reading">reading · 篇章與長題幹</p>
          <p class="text-choice">choice · 選項</p>
          <p class="text-answer">answer · 標準解析</p>
        </div>
      </section>
    </div>

    <!-- ── Components · UI 元件 ── built on the tokens above; wide zones span both columns. -->
    <p
      class="col-span-full border-t border-default pt-6 text-dimmed text-caption font-medium tracking-eyebrow uppercase"
    >
      Components · UI 元件
    </p>

    <!-- Buttons — AppButton intent × size; source of truth for the hierarchy. -->
    <section class="space-y-3 lg:col-span-2">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">
        Buttons · AppButton intents
      </h3>
      <!-- intents × states: default / disabled / loading side by side (spot faint states).
           hover · focus · active are interactive — hover / Tab / press each to check. -->
      <div v-for="intent in buttonIntents" :key="intent" class="flex flex-wrap items-center gap-2">
        <span class="text-dimmed text-caption w-20 shrink-0">{{ intent }}</span>
        <AppButton :intent="intent">default</AppButton>
        <AppButton :intent="intent" disabled>disabled</AppButton>
        <AppButton :intent="intent" loading>loading</AppButton>
      </div>
      <!-- size scale — orthogonal to intent, so shown once (on primary) -->
      <div class="flex flex-wrap items-center gap-2 pt-1">
        <span class="text-dimmed text-caption w-20 shrink-0">size</span>
        <AppButton v-for="s in buttonSizes" :key="s" :size="s">{{ s }}</AppButton>
        <span class="text-dimmed text-caption">hover · focus(Tab)· active 為互動態</span>
      </div>

      <!-- AppSegmented: 選中 = primary、未選 = secondary. -->
      <div class="flex flex-wrap items-center gap-2 pt-1">
        <span class="text-dimmed text-caption w-20 shrink-0">Segmented</span>
        <AppSegmented
          v-model="demoSel"
          :options="toOptions(['列表', '卡片', '樹狀'])"
          label="示範選項"
        />
      </div>

      <!-- leading / trailing icon -->
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-dimmed text-caption w-20 shrink-0">icon</span>
        <AppButton :icon="icons.search">leading</AppButton>
        <AppButton intent="ghost" :trailing-icon="icons.next">trailing</AppButton>
      </div>

      <!-- icon-only buttons (label → aria-label, required) -->
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-dimmed text-caption w-20 shrink-0">IconButton</span>
        <IconButton :icon="icons.menu" label="選單" />
        <IconButton :icon="icons.close" label="關閉" intent="secondary" />
        <IconButton :icon="icons.search" label="搜尋" intent="primary" />
      </div>

      <!-- AppLink: standalone (44px tap height) and inline (underlined). -->
      <div class="text-small flex flex-wrap items-center gap-4">
        <AppLink to="/styleguide" class="text-muted">AppLink · 獨立</AppLink>
        <span>內文中的 <AppLink to="/styleguide" inline>AppLink inline</AppLink></span>
      </div>
    </section>

    <!-- Icon registry — the semantic names app code references (utils/icons). -->
    <section class="space-y-3 lg:col-span-2">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">
        Icons · registry
      </h3>
      <div class="flex flex-wrap gap-3">
        <div
          v-for="[name] in iconEntries"
          :key="name"
          class="border-default flex min-w-20 flex-col items-center gap-1 rounded-card border p-control"
        >
          <UIcon :name="icons[name as keyof typeof icons]" class="text-title-sm" />
          <span class="text-dimmed text-caption">{{ name }}</span>
        </div>
      </div>
    </section>

    <!-- Badges — AppBadge intents and the admission phases first. Then raw UBadge on purpose: it
         sweeps Nuxt UI's native colour/variant scale for comparison (docs/08). -->
    <section class="space-y-3">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">Badges</h3>
      <div class="flex flex-wrap items-center gap-2">
        <AppBadge v-for="i in badgeIntents" :key="i" :intent="i">{{ i }}</AppBadge>
        <PhaseBadge v-for="p in ADMISSION_PHASE_ORDER" :key="p" :phase="p">{{
          ADMISSION_PHASE_LABELS[p]
        }}</PhaseBadge>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UBadge v-for="c in badgeColors" :key="c" :color="c" variant="subtle">{{ c }}</UBadge>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UBadge v-for="v in ['solid', 'soft', 'subtle', 'outline']" :key="v" :variant="v"
          >primary {{ v }}</UBadge
        >
      </div>
    </section>

    <!-- Form controls -->
    <section class="space-y-3">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">Form controls</h3>
      <div class="flex flex-wrap items-end gap-control">
        <UInput placeholder="輸入關鍵字…" class="w-48" />
        <USelect v-model="selectVal" :items="selectItems" value-key="value" class="w-44" />
        <AppSelectMenu
          v-model="menuVal"
          :items="selectItems"
          label="系所"
          placeholder="選擇系所"
          class="w-44"
        />
      </div>
      <AppSelectMenu
        v-model="menuVals"
        multiple
        :items="selectItems"
        label="系所（多選）"
        placeholder="所有系所"
        class="w-64"
      />
      <UFormField label="欄位名稱" required error="錯誤訊息用 error-ink" class="max-w-md">
        <UTextarea placeholder="多行輸入…" :rows="2" class="w-full" />
      </UFormField>
    </section>

    <!-- Feedback -->
    <section class="space-y-3">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">Feedback</h3>
      <div class="space-y-2">
        <UAlert
          v-for="c in alertColors"
          :key="c"
          :color="c"
          variant="subtle"
          :title="`${c} alert`"
          description="說明文字，用來確認雙主題下的可讀性。"
        />
      </div>
      <ErrorState :error="demoError" />
      <EmptyState>沒有符合條件的項目。</EmptyState>
      <div class="space-y-2">
        <USkeleton class="h-4 w-2/3" />
        <USkeleton class="h-4 w-1/2" />
        <USkeleton class="h-24 w-full" />
      </div>
    </section>

    <!-- States (interactive) — drive the QueryState machine to see each branch + transition -->
    <section class="space-y-3">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">
        States (QueryState)
      </h3>
      <AppSegmented v-model="demoState" :options="toOptions(demoStates)" label="切換示範狀態" />
      <QueryState
        :pending="demoState === 'pending'"
        :error="demoState === 'error' ? demoError : null"
        :empty="demoState === 'empty'"
        @retry="demoState = 'data'"
      >
        <template #loading>
          <div class="space-y-2">
            <USkeleton class="h-4 w-40" />
            <USkeleton class="h-4 w-24" />
          </div>
        </template>
        <template #empty>沒有符合條件的項目。</template>
        <div class="border-default text-small rounded-card border p-card">
          資料載入完成的內容範例。
        </div>
      </QueryState>
    </section>

    <!-- Overlays -->
    <section class="space-y-3">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">Overlays</h3>
      <div class="flex flex-wrap gap-2">
        <AppButton intent="secondary" @click="modalOpen = true">UModal</AppButton>
        <AppButton intent="secondary" @click="sheetOpen = true">USlideover</AppButton>
      </div>
      <UModal v-model:open="modalOpen" title="對話框標題" description="說明文字。">
        <template #footer>
          <AppButton @click="modalOpen = false">確定</AppButton>
        </template>
      </UModal>
      <USlideover v-model:open="sheetOpen" side="bottom" title="底部面板" description="說明文字。">
        <template #body>面板內容。</template>
      </USlideover>
    </section>

    <!-- Surfaces -->
    <section class="space-y-3">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">Surfaces</h3>
      <!-- AppCard: 靜態面板。填色 --surface-card（浮於頁面上）+ border-accented 銳邊，內文限 text/text-muted。 -->
      <AppCard>
        <p class="font-medium">AppCard · 靜態</p>
        <p class="text-muted text-small">扁平面板,靠色調層 + 1px 邊框,無陰影。</p>
      </AppCard>
      <!-- interactive: hover 銳化邊框(border-inverted),仍無陰影。 -->
      <AppCard interactive>
        <p class="font-medium">AppCard · interactive</p>
        <p class="text-muted text-small">hover 邊框轉為 inverted 墨線。</p>
      </AppCard>
      <!-- AppList + AppListRow: 容器透明 + hairline 分隔;列自帶 hover。 -->
      <AppList>
        <AppListRow v-for="n in 2" :key="n" interactive class="flex items-center">
          互動清單列 {{ n }} · hover 提亮
        </AppListRow>
      </AppList>
      <AppBoard>
        <p>Board 黑板面 · board-ink 粉筆字（只放題目）</p>
      </AppBoard>
    </section>

    <!-- Navigation -->
    <section class="space-y-3">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">Navigation</h3>
      <div class="flex flex-wrap items-center gap-4">
        <UPagination v-model:page="page" :total="120" :items-per-page="20" />
        <ClientOnly><ColorModeToggle /></ClientOnly>
      </div>
    </section>

    <!-- Prose (MDC content) — the @tailwindcss/typography mapping recoloured to --ui-* roles.
         Mirrors how question stems/choices/explanations render markdown. -->
    <section class="space-y-3 lg:col-span-2">
      <h3 class="text-muted text-caption font-medium tracking-eyebrow uppercase">Prose (MDC)</h3>
      <div class="prose prose-sm max-w-none">
        <h4>標題範例</h4>
        <p>
          內文段落，含 <a href="#">連結</a>、<code>inline code</code> 與 <strong>粗體</strong>。
        </p>
        <ul>
          <li>清單項目一</li>
          <li>清單項目二</li>
        </ul>
        <blockquote>引用區塊範例。</blockquote>
      </div>
      <!-- Same prose on the blackboard surface → chalk text + chalk links (Board's .board.prose). -->
      <AppBoard prose>
        <p>黑板題幹：<a href="#">連結</a> 與 <code>code</code> 在粉筆色下的呈現。</p>
      </AppBoard>
    </section>
  </div>
</template>
