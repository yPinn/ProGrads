<script setup lang="ts">
import { icons } from "~/utils/icons";

useSeoMeta({
  title: "隱私說明",
  description: "ProGrads 如何統計流量、處理錯誤回報，以及瀏覽器如何保存顯示設定與練習成績。",
});
</script>

<template>
  <UContainer class="py-page">
    <div class="mx-auto max-w-reading">
      <PageHeader title="隱私說明" />

      <div class="prose prose-sm max-w-none space-y-6">
        <AppCard as="section">
          <SectionHeading>匿名流量統計</SectionHeading>
          <p class="text-default mt-2">
            本站沒有登入功能，也不放廣告。我們用 Cloudflare Web Analytics
            統計各頁的瀏覽次數、訪客來自哪些網站和國家，以及使用的瀏覽器和裝置類型。
          </p>
          <p class="text-default mt-2">
            這項統計不使用 Cookie 或瀏覽器的本機儲存空間，也不會用 IP
            位址或瀏覽器資訊辨識個人。我們無法從統計中得知你是否曾經來過，也不統計按鈕的點擊次數。
          </p>
        </AppCard>

        <AppCard as="section">
          <SectionHeading>IP 位址與瀏覽器設定</SectionHeading>
          <p class="text-default mt-2">
            為了避免短時間內大量請求影響其他人使用，本站會依 IP
            位址限制請求次數。你選擇的淺色或深色模式會保存在瀏覽器裡。
          </p>
        </AppCard>

        <AppCard as="section">
          <SectionHeading>練習成績</SectionHeading>
          <p class="text-default mt-2">
            如果考卷可以合計多科總分，每科最近一次的成績和時間只會保存在這個瀏覽器，不會傳送給我們。你可以在同組任一份考卷的頁面按「清除本組成績」，一次清除這組紀錄。
          </p>
        </AppCard>

        <AppCard as="section">
          <SectionHeading>回報錯誤</SectionHeading>
          <p class="text-default mt-2">
            我們會記下你回報的是哪一題、錯誤類型和你填寫的說明。請勿在說明中留下姓名、電話等個人資料。
          </p>
        </AppCard>

        <AppCard as="section">
          <SectionHeading>有隱私方面的疑問嗎？</SectionHeading>
          <p class="text-default mt-2">歡迎到 GitHub Issues 提問。內容會公開，請勿留下個人資料。</p>
          <AppButton
            to="https://github.com/yPinn/ProGrads/issues/new"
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
