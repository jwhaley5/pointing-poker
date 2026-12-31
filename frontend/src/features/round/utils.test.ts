import { expect, it } from "vitest"
import { closestCard } from "./utils"

it.each([
  [3.99, "3"],
  [4, "5"],
  [4.01, "5"],
  [5, "5"],
  [6.5, "8"],
  [10.5, "13"],
] as const)("suggests the nearest card for %s, breaking ties upward", (average, card) => {
  expect(closestCard(average)).toBe(card)
})
