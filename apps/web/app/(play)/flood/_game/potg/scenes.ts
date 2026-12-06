import type { Hl } from './pick';
import { Scene1 } from './scene1';
import { Scene2 } from './scene2';
import { Scene3 } from './scene3';
import { Scene4 } from './scene4';
import type { Stage, StageOpts } from './stage';

export type { Stage, StageOpts };

/** Builds the scene the Play of the Game drew. Loads three.js, so import this file lazily. */
export function makeStage(hl: Hl, o: StageOpts): Stage {
  if (hl.scene === 2) return new Scene2(hl, o);
  if (hl.scene === 3) return new Scene3(hl, o);
  if (hl.scene === 4) return new Scene4(hl, o);
  return new Scene1(hl, o);
}
