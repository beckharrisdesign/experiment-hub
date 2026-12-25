"use client";

import type { AnchorHTMLAttributes } from "react";
import { trackBlogClick, type BlogClick } from "@/lib/analytics";
import { blogUrl } from "@/lib/blog-links";

interface BlogLinkProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "href" | "onClick"
> {
  /** Path on peaceloveandcompost.com. */
  path: string;
  click: BlogClick;
}

/** A plain link to the blog. It opens whether or not the click is counted. */
export function BlogLink({ path, click, children, ...props }: BlogLinkProps) {
  return (
    <a
      {...props}
      href={blogUrl(path, click.link === "footer" ? "footer" : "landing")}
      onClick={() => trackBlogClick(click)}
    >
      {children}
    </a>
  );
}
