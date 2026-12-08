import { describe, expect, it } from "vitest";
import { fileToDocumentHtml, titleFromFilename } from "@/lib/content";

describe("file import", () => {
  it("converts markdown into rich text html", async () => {
    const { title, html } = await fileToDocumentHtml(
      "release-notes.md",
      Buffer.from("# Release notes\n\n- Faster saves\n- Sharing roles\n"),
    );

    expect(title).toBe("release notes");
    expect(html).toContain("<h1>Release notes</h1>");
    expect(html).toContain("<li>Faster saves</li>");
  });

  it("turns plain text into paragraphs and escapes markup", async () => {
    const { html } = await fileToDocumentHtml(
      "notes.txt",
      Buffer.from("First line\ncontinuation\n\n<script>alert(1)</script> safe & sound"),
    );

    expect(html).toContain("First line<br />continuation");
    expect(html).not.toContain("<script");
    expect(html).toContain("safe &amp; sound");
  });

  it("rejects unsupported extensions with a clear message", async () => {
    await expect(fileToDocumentHtml("report.pdf", Buffer.from("nope"))).rejects.toMatchObject({
      status: 400,
    });
  });

  it("rejects a .docx that is not a real zip archive", async () => {
    await expect(
      fileToDocumentHtml("fake.docx", Buffer.from("just text")),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects binary content uploaded with a text extension", async () => {
    await expect(
      fileToDocumentHtml("binary.txt", Buffer.from([0x00, 0x01, 0x02, 0x03])),
    ).rejects.toMatchObject({ status: 400 });
  });

  it("derives a readable title from the filename", () => {
    expect(titleFromFilename("my_project-plan_v2.docx")).toBe("my project plan v2");
    expect(titleFromFilename(".md")).toBe("Imported document");
  });
});
