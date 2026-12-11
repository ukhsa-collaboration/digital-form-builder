import { getBackLink } from "server/plugins/engine/helpers";

const returnUrl = "/f/summary";
const q = `?returnUrl=${encodeURIComponent(returnUrl)}`;

const backLinkFor = (page: string, progress: string[]) =>
  getBackLink(
    { path: `/f/${page}`, url: { search: q }, query: { returnUrl } } as any,
    progress
  );

describe("getBackLink within a change journey", () => {
  const journey = [
    "/f/summary",
    `/f/postcode${q}`,
    `/f/select${q}`,
    `/f/postcode${q}`,
    `/f/select${q}`,
    `/f/confirm${q}`,
  ];

  test("the first page of the journey goes back to returnUrl", () => {
    expect(backLinkFor("postcode", journey.slice(0, 2))).toBe(returnUrl);
  });

  test("a later page goes back to the previous page of the same journey", () => {
    expect(backLinkFor("select", journey.slice(0, 3))).toBe(`/f/postcode${q}`);
    expect(backLinkFor("confirm", journey)).toBe(`/f/select${q}`);
  });

  test("revisiting a page does not make back loop between pages", () => {
    expect(backLinkFor("postcode", journey.slice(0, 4))).toBe(returnUrl);
  });

  test("goes to returnUrl when the page is not tracked in progress", () => {
    expect(backLinkFor("confirm", [])).toBe(returnUrl);
  });
});
