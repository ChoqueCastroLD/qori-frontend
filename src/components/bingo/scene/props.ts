// What each date adds to the hall.
import { Group } from "three";
import type { Theme } from "../types";
import type { Shared } from "./kit";
import type { Look } from "./look";
import type { Now } from "./now";

export class Props {
  readonly group = new Group();
  constructor(_shared: Shared, _look: Look, _theme: Theme) {}
  setLevel(_level: number): void {}
  update(_now: Now): void {}
  dispose(): void {}
}
