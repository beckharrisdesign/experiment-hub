/** The one block that goes on the blog (plc-newsletter-resend 4.13). */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PLC_NEWS_HOST } from "@/lib/plc-newsletter/config";

const read = (name: string) =>
  readFileSync(join(__dirname, "../../openspec/changes/plc-newsletter-resend/blog", name), "utf8");

describe("the footer form", () => {
  const block = read("footer-form.html");

  it("is one Custom HTML block with nothing from WordPress in it", () => {
    expect(block.match(/<!-- wp:/g)).toHaveLength(1);
    expect(block.trimStart().startsWith("<!-- wp:html -->")).toBe(true);
    expect(block).not.toMatch(/jetpack|wordpress|<script/i);
  });

  it("asks for an email address and nothing else, and posts it to the signup", () => {
    document.body.innerHTML = block;
    const form = document.querySelector("form")!;
    expect(form.action).toBe(`https://${PLC_NEWS_HOST}/join`);
    expect(form.method).toBe("post");
    expect([...form.querySelectorAll("input")].map((input) => [input.name, input.type, input.required])).toEqual([["email", "email", true]]);
    expect(form.querySelector("label")?.htmlFor).toBe(form.querySelector("input")?.id);
  });
});

describe("the saved footer", () => {
  it("still has the block it would put back", () => {
    expect(read("footer-before.html").match(/<!-- wp:jetpack\/subscriptions /g)).toHaveLength(1);
  });
});
