<script setup lang="ts">
import { icons } from "~/utils/icons";

useSeoMeta({
  title: "著作權與回報",
  description: "ProGrads 的收錄範圍，以及如何回報錯誤或要求取下內容（DMCA）。",
});
</script>

<template>
  <UContainer class="py-page">
    <div class="mx-auto max-w-reading">
      <PageHeader title="著作權與回報" />

      <div class="prose prose-sm max-w-none space-y-6">
        <AppCard as="section">
          <SectionHeading>收錄範圍</SectionHeading>
          <p class="text-default mt-2">
            只收錄<strong>官方已公開</strong>的考古題，並附上官方來源連結；部分考卷的來源仍在補齊。
            不轉載官方或他人撰寫的詳解。考題引用的第三方文章，收到權利人通知就取下。
          </p>
        </AppCard>

        <AppCard as="section">
          <SectionHeading>AI 解析，僅供參考</SectionHeading>
          <p class="text-default mt-2">
            解析由 AI 生成，可能有錯。經過複查的解析會標示「AI 已複查」或「人工驗證」，
            答案有爭議的會標示「有疑義」。
          </p>
        </AppCard>

        <AppCard as="section">
          <SectionHeading>非營利</SectionHeading>
          <p class="text-default mt-2">不收費、不放廣告，主機費用由捐贈支應。</p>
        </AppCard>

        <AppCard as="section">
          <SectionHeading>回報錯誤或要求取下</SectionHeading>
          <p class="text-default mt-2">題目或解析有誤，請在該題頁面按「回報錯誤」。</p>
          <p class="text-default mt-2">
            若你是權利人，認為某份考題不應收錄、來源標示有誤，或有其他著作權爭議，請到 GitHub Issues
            提出，標題註明「DMCA / 內容爭議」，並附上題目或考卷的連結。我們會儘速下架或更正。
          </p>
          <AppButton
            to="https://github.com/yPinn/ProGrads/issues/new?title=DMCA%20%2F%20%E5%85%A7%E5%AE%B9%E7%88%AD%E8%AD%B0"
            target="_blank"
            rel="noopener noreferrer"
            intent="primary"
            :trailing-icon="icons.externalLink"
            class="mt-4 not-prose"
          >
            前往 GitHub Issues
          </AppButton>
        </AppCard>
      </div>
    </div>
  </UContainer>
</template>
