/** What a reader sees at each step (plc-newsletter-resend 4.9; words in design.md). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Confirming from "@/app/plc-newsletter/Confirming";
import Sending from "@/app/plc-newsletter/Sending";

const EMAIL = "rosa@example.com";
const POST = { link: "https://peaceloveandcompost.com/week/", title: "Central Texas, Dec 25–31", summary: "What to do." };

let fetchMock: ReturnType<typeof vi.fn>;
const answers = (...results: string[]) => {
  for (const result of results) fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ result })));
};
beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const heading = (name: string) => screen.findByRole("heading", { level: 1, name });
const body = () => document.body.textContent ?? "";

describe("Check your inbox", () => {
  it("doesn't say an email was sent until one was", async () => {
    let answer: (r: Response) => void = () => {};
    fetchMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(<Sending address={EMAIL} from="address" />);
    expect(body()).not.toMatch(/just sent|Sent to/);
    answer(new Response('{"result":"sent"}'));
    await screen.findByText("Sent to");
    expect(body()).toContain("Open the email I just sent and tap Yes, sign me up. No account, no password.");
    expect(body()).toContain(EMAIL);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks for nothing more when the email already went", async () => {
    render(<Sending address={EMAIL} from="address" answer="sent" />);
    await heading("Check your inbox");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lets a reader fix the address, or change their mind", async () => {
    render(<Sending address={EMAIL} from="address" answer="sent" />);
    fireEvent.click(screen.getByRole("button", { name: "Wrong address? Fix it" }));
    const field = screen.getByLabelText<HTMLInputElement>("Your email address");
    expect(field.value).toBe(EMAIL);
    expect(field.form?.getAttribute("action")).toBe("/plc-newsletter/join");
    expect(field.form?.method).toBe("post");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Your email address")).toBeNull();
  });

  it("points to the first email instead of sending a second", async () => {
    answers("already-sent");
    render(<Sending address={EMAIL} from="address" />);
    await heading("Look for the first email");
    expect(body()).toContain("so I won’t send a second");
  });

  it("says plainly when it didn't send, and tries again", async () => {
    answers("failed", "sent");
    render(<Sending address={EMAIL} from="address" />);
    const title = await heading("That didn’t send");
    // Focus moves in an effect, a moment after the heading changes.
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(body()).toContain(`no email is on its way to ${EMAIL}. Your address wasn’t saved.`);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await heading("Check your inbox");
    await screen.findByText("Sent to");
  });

  it("counts anything it can't read as not sent", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    render(<Sending address={EMAIL} from="address" />);
    await heading("That didn’t send");
    cleanup();
    fetchMock.mockResolvedValueOnce(new Response("<html>"));
    render(<Sending address={EMAIL} from="address" />);
    await heading("That didn’t send");
  });

  it("asks them back tomorrow when the day is full", async () => {
    answers("day-full");
    render(<Sending address={EMAIL} from="address" />);
    await heading("Try again tomorrow");
    expect(screen.getByRole("link", { name: "Back to the blog" }).getAttribute("href")).toBe("https://peaceloveandcompost.com/");
  });
});

describe("the confirm page", () => {
  it("finishes by itself, once, and shows this week's post", async () => {
    answers("in");
    render(<Confirming link="good" post={POST} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Adding you now");
    const title = await heading("You’re in");
    // Focus moves in an effect, a moment after the heading changes.
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(screen.getByRole("link", { name: "Read this week’s post" }).getAttribute("href")).toBe(POST.link);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]).toEqual(["/plc-newsletter/api/confirm", { method: "POST" }]);
  });

  it("never says they're in when it failed, and the button tries again", async () => {
    answers("failed", "in");
    render(<Confirming link="good" post={null} />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Adding you now");
    fireEvent.click(screen.getByRole("button", { name: "Finish signing up" }));
    await heading("You’re in");
    expect(screen.getByRole("link", { name: "Back to the blog" })).toBeTruthy();
  });

  it("replaces an old link in one tap, without showing whose it was", async () => {
    answers("sent");
    render(<Confirming link="expired" post={null} />);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send me a new link" }));
    await screen.findByText(/Open the email I just sent/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ from: "link" });
    expect(screen.queryByText("Sent to")).toBeNull();
  });

  it("asks for the address when a link can't be read", async () => {
    render(<Confirming link="broken" post={null} />);
    await heading("This link doesn’t work");
    expect(screen.getByLabelText("Your email address")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
