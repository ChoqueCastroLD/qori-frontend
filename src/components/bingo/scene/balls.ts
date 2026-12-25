// How a bingo ball looks: its letter's colour, a white disc with the letter on
// one side and the number on the other. All 75 share one sheet of labels.
import { Vector4, type CanvasTexture, type IUniform, type ShaderMaterial } from "three";
import { LETTERS, LETTER_COLORS, letterOf } from "../types";
import { canvasTexture, LIGHT, rgb, shader, type Shared } from "../../hall/scene/kit";
import { DISPLAY, fitText, type Fonts } from "../../hall/scene/text";

const COLS = 16, ROWS = 5, CELL = 128;

/** The labels: cells 0 to 74 are the numbers (with their letter on top), 75 to 79 the letters alone. */
export function ballSheet(fonts: Fonts): CanvasTexture {
  const { c, tex } = canvasTexture(COLS * CELL, ROWS * CELL);
  fonts.paint(() => {
    c.fillStyle = "#ffffff"; c.fillRect(0, 0, COLS * CELL, ROWS * CELL);
    for (let i = 0; i < 80; i++) {
      const x = (i % COLS) * CELL + CELL / 2, y = Math.floor(i / COLS) * CELL + CELL / 2, letter = i < 75 ? letterOf(i + 1) : LETTERS[i - 75];
      c.fillStyle = "#0b1f1a";
      if (i < 75) {
        fitText(c, String(i + 1), x, y + 16, 800, 70, DISPLAY, 90);
        fitText(c, letter, x, y - 34, 800, 34, DISPLAY, 40);
      } else fitText(c, letter, x, y, 800, 98, DISPLAY, 96);
    }
    tex.needsUpdate = true;
  });
  return tex;
}

const VERT = /* glsl */ `
#ifdef USE_INSTANCING
attribute float aBall;
#else
uniform float uBall;
#endif
varying vec3 vO; varying vec3 vN; varying vec3 vW; varying float vBall;
void main() {
  vO = normalize(position);
  #ifdef USE_INSTANCING
  mat4 m = modelMatrix * instanceMatrix; vBall = aBall;
  #else
  mat4 m = modelMatrix; vBall = uBall;
  #endif
  vec4 w = m * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(m) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = /* glsl */ `
${LIGHT}
uniform sampler2D uSheet; uniform vec3 uLetters[5]; uniform vec4 uOwn;
varying vec3 vO; varying vec3 vN; varying vec3 vW; varying float vBall;
void main() {
  vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
  float li = floor((vBall - 0.5) / 15.0);
  vec3 base = li < 0.5 ? uLetters[0] : li < 1.5 ? uLetters[1] : li < 2.5 ? uLetters[2] : li < 3.5 ? uLetters[3] : uLetters[4];
  // The disc: letter on the +z side, number on the other.
  vec2 d = vec2(vO.z > 0.0 ? vO.x : -vO.x, vO.y) / 0.64;
  float r = length(d), px = fwidth(r), cell = vO.z > 0.0 ? 75.0 + li : vBall - 1.0;
  vec2 uv = (vec2(mod(cell, ${COLS}.0), floor(cell / ${COLS}.0)) + 0.5 + vec2(d.x, -d.y) * 0.47) / vec2(${COLS}.0, ${ROWS}.0);
  vec3 label = texture2D(uSheet, vec2(uv.x, 1.0 - uv.y)).rgb;
  float disc = 1.0 - smoothstep(1.0 - px, 1.0, r), ring = smoothstep(1.0, 1.0 + px, r) * (1.0 - smoothstep(1.1, 1.1 + px, r));
  vec3 c = mix(mix(base, base * 0.55, ring), label, disc);
  float lit = 0.5 + 0.5 * smoothstep(-0.25, 0.35, dot(n, KEY));
  // The glint stays off the label: nothing may sit on the letter or the number.
  float glint = smoothstep(0.93, 0.975, dot(reflect(-KEY, n), v)) * 0.7 * (1.0 - disc) + pow(1.0 - max(dot(n, v), 0.0), 3.5) * 0.4;
  // The ball in the spotlight keeps its own light when the hall goes dark.
  vec3 light = mix(hallLight(vW), vec3(1.12), uOwn.x);
  gl_FragColor = vec4((c * lit + glint) * light + uOwn.y, 1.0);
}`;

/** `own` x: how much the ball ignores the hall's light; y: a white flash. */
export function ballMaterial(shared: Shared, sheet: CanvasTexture, hero: boolean): ShaderMaterial & { uniforms: { uOwn: IUniform<Vector4>; uBall: IUniform<number> } } {
  return shader(shared, VERT, FRAG, { uSheet: { value: sheet }, uLetters: { value: LETTERS.map((l) => rgb(LETTER_COLORS[l])) }, uOwn: { value: new Vector4(hero ? 1 : 0, 0, 0, 0) }, uBall: { value: 1 } }) as never;
}
