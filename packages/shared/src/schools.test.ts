import { describe, expect, it } from "vitest";
import { AdmissionScheduleItemSchema } from "./admissions.js";
import { SchoolSchema } from "./schools.js";

describe("school responses across releases", () => {
  const school = { id: "s1", slug: "ntu", name: "國立臺灣大學" };

  it("accepts older responses and rows awaiting seed", () => {
    expect(SchoolSchema.parse(school)).toEqual(school);
    const pending = { ...school, shortName: null, admissionsUrl: null };
    expect(SchoolSchema.parse(pending)).toEqual(pending);
  });

  it("keeps the short name and accepts only HTTPS admissions links", () => {
    const data = { ...school, shortName: "臺大", admissionsUrl: "https://example.edu.tw/" };
    expect(SchoolSchema.parse(data)).toEqual(data);
    const insecure = { ...data, admissionsUrl: "http://example.edu.tw/" };
    expect(SchoolSchema.safeParse(insecure).success).toBe(false);
  });

  it("keeps schedule school labels compatible without a school id", () => {
    const label = { slug: school.slug, name: school.name };
    const schema = AdmissionScheduleItemSchema.shape.school;
    expect(schema.parse(label)).toEqual(label);
    expect(schema.parse({ ...label, shortName: null }).shortName).toBeNull();
    expect(schema.parse({ ...label, shortName: "臺大" }).shortName).toBe("臺大");
  });
});
