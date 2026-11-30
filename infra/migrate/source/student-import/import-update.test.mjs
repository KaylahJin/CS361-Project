import { describe, expect, it } from "vitest";
import { mergeStudentForUpdate } from "./import-update.mjs";
import { parseStudentCsv, parseStudentCoursesCsv } from "./import-validation.ts";

describe("mergeStudentForUpdate", () => {
  it("keeps existing optional values when a CSV row leaves them blank", () => {
    expect(
      mergeStudentForUpdate(
        { phone: "0800000001", birth_date: "2002-01-15", gpa: 3.2 },
        { phone: null, birth_date: null, gpa: null },
      ),
    ).toEqual({ phone: "0800000001", birth_date: "2002-01-15", gpa: 3.2 });
  });

  describe("student import validation", () => {
    it("reports a bad row number and reason", () => {
      expect(() =>
        parseStudentCsv(
          "student_id,first_name,last_name,email,phone,birth_date,curriculum,gpa\n" +
          "6100000001,เอ,ทดสอบ,invalid-email,,,61,3.20",
        ),
      ).toThrow(/row 2.*email is not valid/i);
    });

    it("rejects ENROLLED rows that contain a grade", () => {
      expect(() =>
        parseStudentCoursesCsv(
          "student_id,course_code,status,grade_point\n" +
          "6100000001,คพ.101,ENROLLED,3.00",
        ),
      ).toThrow(/row 2.*ENROLLED records must leave grade_point empty/i);
    });
  });
});
