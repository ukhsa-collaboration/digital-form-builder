import { isEmpty } from "../helpers";

test("isEmpty returns the correct value", () => {
  expect(isEmpty(1 as any)).toBeFalsy();
  expect(isEmpty(0 as any)).toBeFalsy();
  expect(isEmpty(-0 as any)).toBeFalsy();
  expect(isEmpty("boop")).toBeFalsy();

  expect(isEmpty("")).toBeTruthy();
  expect(isEmpty(``)).toBeTruthy();
  expect(isEmpty(undefined)).toBeTruthy();
});
