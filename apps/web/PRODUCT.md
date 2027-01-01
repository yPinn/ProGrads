# Product

<!-- impeccable:product-schema 1 -->

設計工作用的產品脈絡。色彩、字級與間距另記於[視覺規格](DESIGN.md)，完整範圍記於[產品定位與範圍](../../docs/00-product.md)。

## Platform

web

## Users

台灣研究所考生，多為大學高年級、應屆與重考生。在報名季密集查詢校系招生資料、練歷屆考古題、追蹤時程。

## Product Purpose

把散落各處的備考資訊整合成單一入口，從「該考哪間、怎麼準備」到「考古題練到會」。

## Operating Context

依裝置分工，不採 mobile-first。手機與平板只留查詢與練題的主要流程，需要寬度的功能不提供縮小版：

- **Desktop**：查詢效率。跨校系並排比對組別、名額、錄取率與考科佔分；依考科、學校、年度檢索考古題。
- **Phone**：快速確認。臨時查某校系時程或某張卷的題號。
- **Tablet**：閱讀與練題。題幹、選項、解析的長文閱讀。

## Capabilities and Constraints

Nuxt 4 + Nuxt UI 4 + Tailwind 4。內容頁在 server 端渲染，[資料由邊緣快取](../../docs/01-architecture.md#渲染策略)。題目含 KaTeX 數學式與程式碼。

## Brand Commitments

**安靜的小班教室**：像考古題解題班，沉穩、可信賴、低干擾，結果優先。配色取自 Winslow Homer《A Basket of Clams》，低飽和。

- 標題與長文用明體建立識別，介面文字用無襯線體。
- 介面扁平，層次靠色調與邊框；黑板是唯一帶陰影的例外，也是唯一的招牌，只用來寫題目。
- 查資料的頁面緊湊，練題的頁面留白；解析與長文放在紙上。
- 筆跡只做兩件事：圈出目前位置、批改答案。
- 動效不拖慢結果：一次只有一個東西在畫，清單不做進場動畫。

## Accessibility & Inclusion

- 內文對比達 WCAG AA。
- `prefers-reduced-motion` 時全站關閉動效。
- 觸控目標至少 44px。
