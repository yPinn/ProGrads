<script setup lang="ts">
import { reactive } from "vue";
import { CreateErrorReportSchema, type ErrorReportType } from "@prograds/shared";
import type { FormSubmitEvent } from "@nuxt/ui";
import { errorText } from "~/utils/api-error";
import { ERROR_REPORT_TYPE_LABELS } from "~/utils/report-labels";
import { useSubmitErrorReport } from "~/composables/useSubmitErrorReport";

// questionExternalId comes from the page, not the user — the form only collects type+description.
const props = defineProps<{ questionExternalId: string }>();
const open = defineModel<boolean>("open", { default: false });

const formSchema = CreateErrorReportSchema.omit({ questionExternalId: true });
const state = reactive<{ type: ErrorReportType | undefined; description: string }>({
  type: undefined,
  description: "",
});

// The contract decides what is valid; only the wording is ours, because zod's own is English.
const FIELD_MESSAGES: Record<string, string> = {
  type: "請選擇錯誤類型。",
  description: "請寫下問題，最多 2000 字。",
};
function validate(values: Partial<typeof state>) {
  const { error } = formSchema.safeParse(values);
  return (error?.issues ?? []).map(({ path }) => {
    const name = String(path[0]);
    return { name, message: FIELD_MESSAGES[name] ?? "內容有誤，請檢查。" };
  });
}

const typeOptions = Object.entries(ERROR_REPORT_TYPE_LABELS).map(([value, label]) => ({
  label,
  value: value as ErrorReportType,
}));

const toast = useToast();
const { mutate, isPending } = useSubmitErrorReport();

function onSubmit(event: FormSubmitEvent<typeof state>) {
  mutate(
    { questionExternalId: props.questionExternalId, ...formSchema.parse(event.data) },
    {
      onSuccess: () => {
        toast.add({ title: "回報已送出，感謝協助", color: "success" });
        open.value = false;
        state.type = undefined;
        state.description = "";
      },
      onError: (error) => {
        toast.add({ title: "送出失敗", description: errorText(error), color: "error" });
      },
    },
  );
}
</script>

<template>
  <UModal v-model:open="open" title="回報此題錯誤" description="協助我們修正題目或解析的問題。">
    <template #body>
      <UForm :validate="validate" :state="state" class="space-y-4" @submit="onSubmit">
        <UFormField label="錯誤類型" name="type" required>
          <USelect
            v-model="state.type"
            :items="typeOptions"
            value-key="value"
            placeholder="選擇錯誤類型"
            class="w-full"
          />
        </UFormField>
        <UFormField label="描述" name="description" required>
          <UTextarea
            v-model="state.description"
            :rows="4"
            placeholder="請描述問題（例如：第 3 題答案應為 B，不是 A）"
            class="w-full"
          />
        </UFormField>
        <div class="flex justify-end gap-2">
          <AppButton intent="ghost" :disabled="isPending" @click="open = false">取消</AppButton>
          <AppButton type="submit" intent="primary" :loading="isPending">送出回報</AppButton>
        </div>
      </UForm>
    </template>
  </UModal>
</template>
