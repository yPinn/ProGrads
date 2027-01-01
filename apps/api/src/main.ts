import "reflect-metadata";
import helmet from "@fastify/helmet";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { Logger } from "nestjs-pino";
import { cleanupOpenApiDoc, ZodValidationPipe } from "nestjs-zod";
import { AppModule } from "./app.module.js";
import { HttpExceptionFilter } from "./common/http-exception.filter.js";
import type { Env } from "./config/env.js";

async function bootstrap(): Promise<void> {
  // Rate limits key on request.ip, so read it from X-Forwarded-For when the peer is the local proxy.
  // Use address ranges, not a hop count: Fastify treats a numeric trustProxy as "trust nothing".
  const adapter = new FastifyAdapter({ trustProxy: "loopback, uniquelocal" });
  const app = await NestFactory.create<NestFastifyApplication>(AppModule, adapter, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  const configService = app.get<ConfigService<Env, true>>(ConfigService);
  await app.register(helmet);
  app.setGlobalPrefix("api/v1");
  app.useGlobalPipes(new ZodValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());

  // Allow the primary web origin and, during a site migration, one additional exact origin.
  // credentials:true so the httpOnly auth cookie can flow once auth lands.
  const webOrigin = configService.getOrThrow<string>("WEB_BASE_URL");
  const additionalWebOrigin = configService.get<string>("WEB_ADDITIONAL_ORIGIN");
  app.enableCors({
    origin: additionalWebOrigin ? [webOrigin, additionalWebOrigin] : webOrigin,
    credentials: true,
  });

  // Tags declared here in logical (domain) order with descriptions; controller @ApiTags
  // values must match these slugs (all lowercase plural). See docs/05-api-conventions.md.
  const config = new DocumentBuilder()
    .setTitle("ProGrads API")
    .setDescription("台灣研究所考試備考平台 API — 考古題、AI 解析、報名情報。")
    .setVersion("0.1.0")
    .addTag("health", "存活探針")
    .addTag("categories", "L1 大類組（理工 / 商管 / 人文）")
    .addTag("tracks", "L2 所別 / 類組（導覽主軸）")
    .addTag("subjects", "考科（全域共用題庫）")
    .addTag("schools", "學校")
    .addTag("departments", "系所（跨軸：track ↔ school）")
    .addTag("faculty", "師資陣容（系所 × 研究方向 × 論文佐證）")
    .addTag("exams", "考卷（school × dept × year；含合科卷）")
    .addTag("questions", "題目（題庫內容；跨校練單科 / 考卷視圖）")
    .addTag("admissions", "招生情報（系所組別 × 逐年梯次：名額 / 考科 / 日程）")
    .addTag("schedules", "招生行事曆（報名 / 筆試 / 面試 / 放榜事件）")
    .addTag("stats", "平台統計（全站總覽數字）")
    .addTag("coverage", "內容清點（content repo 建置狀況，僅本機開發）")
    .addTag("reports", "錯誤回報（題目 / 解析問題回報）")
    .build();
  const document = cleanupOpenApiDoc(SwaggerModule.createDocument(app, config));
  SwaggerModule.setup("api/v1/docs", app, document, {
    jsonDocumentUrl: "api/v1/docs-json",
    customSiteTitle: "ProGrads API Docs",
    swaggerOptions: { operationsSorter: "alpha", persistAuthorization: true },
  });

  const port = configService.getOrThrow<number>("PORT");
  const host = configService.getOrThrow<string>("HOST");
  await app.listen({ port, host });
}

void bootstrap();
