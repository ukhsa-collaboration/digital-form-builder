import { createContext } from "react";

export const FlyoutContext = createContext({
  count: 0,
  increment: (): void => undefined,
  decrement: (): void => undefined,
});
