// WebGL2 renderer for LumaEdit
// Renders images via the full color grading pipeline (stages 1-10)

import { compileShader, createProgram } from './shaders'
import {
  BasicAdjustments,
  GradingState,
  LutState,
  EffectsState,
  CurveChannel,
  CurvePoint,
  CropState,
  HslState,
  HslBandName,
  EditState,
} from '../types/edit'
import { defaults } from '../state/defaults'
import { generateCurveLUTs } from './curves'
import { Lut3D, parseCube } from './lut'
import { computeExportDimensions } from './geometry'
import { readLut } from '../ipc'

const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_texCoord;
out vec2 v_screenUv;

uniform vec2 u_quadScale;
uniform vec2 u_quadOffset;

uniform float u_cropX;
uniform float u_cropY;
uniform float u_cropWidth;
uniform float u_cropHeight;
uniform float u_cropAngle;
uniform float u_cropRotate90;
uniform float u_cropFlipH;
uniform float u_cropFlipV;
uniform float u_imageAspect;

void main() {
    v_screenUv = a_texCoord;

    // 1. Apply display-space crop box first so cropping matches rotated/flipped screen orientation
    vec2 uv = vec2(u_cropX, u_cropY) + a_texCoord * vec2(u_cropWidth, u_cropHeight);

    // 2. Straighten in isotropic pixel space with auto-inscribe zoom so edges never clip to black
    if (u_cropAngle != 0.0) {
        float rot = mod(u_cropRotate90, 360.0);
        float rawAspect = max(u_imageAspect, 0.1);
        float effAspect = (abs(rot - 90.0) < 1.0 || abs(rot - 270.0) < 1.0) ? (1.0 / rawAspect) : rawAspect;
        float rad = radians(u_cropAngle);
        float c = cos(rad);
        float s = sin(rad);
        float ac = abs(c);
        float as = abs(s);
        float scale = 1.0 / max(ac + as / effAspect, effAspect * as + ac);

        vec2 d = (uv - vec2(0.5)) * scale;
        d.x *= effAspect;
        vec2 rotated = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
        rotated.x /= effAspect;
        uv = vec2(0.5) + rotated;
    }

    // 3. Apply Flip H/V in display orientation
    if (u_cropFlipH > 0.5) uv.x = 1.0 - uv.x;
    if (u_cropFlipV > 0.5) uv.y = 1.0 - uv.y;

    // 4. Rotate 90-degree increments back to source texture space
    float rot = mod(u_cropRotate90, 360.0);
    vec2 du = uv - vec2(0.5);
    if (abs(rot - 90.0) < 1.0) {
        uv = vec2(0.5 + du.y, 0.5 - du.x);
    } else if (abs(rot - 180.0) < 1.0) {
        uv = vec2(1.0 - uv.x, 1.0 - uv.y);
    } else if (abs(rot - 270.0) < 1.0) {
        uv = vec2(0.5 - du.y, 0.5 + du.x);
    }

    v_texCoord = uv;
    vec2 pos = a_position * u_quadScale + u_quadOffset;
    gl_Position = vec4(pos, 0.0, 1.0);
}
`

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 v_texCoord;
in vec2 v_screenUv;
out vec4 fragColor;

uniform sampler2D u_image;
uniform float u_temperature;
uniform float u_tint;
uniform float u_exposure;
uniform float u_contrast;
uniform float u_highlights;
uniform float u_shadows;
uniform float u_whites;
uniform float u_blacks;
uniform float u_saturation;
uniform float u_vibrance;

// Stage 6: HSL (8 bands: red, orange, yellow, green, aqua, blue, purple, magenta)
uniform vec3 u_hslBands[8];
uniform bool u_hasHsl;

// Stage 7: Curves
uniform sampler2D u_curveMaster;
uniform sampler2D u_curveRed;
uniform sampler2D u_curveGreen;
uniform sampler2D u_curveBlue;
uniform bool u_hasCurveRed;
uniform bool u_hasCurveGreen;
uniform bool u_hasCurveBlue;

// Stage 8: Grading uniforms
uniform vec3 u_gradingShadows;
uniform vec3 u_gradingMidtones;
uniform vec3 u_gradingHighlights;
uniform float u_gradingBlending;
uniform float u_gradingBalance;

// Stage 9: 3D LUT uniforms
uniform sampler3D u_lut3d;
uniform bool u_hasLut;
uniform float u_lutIntensity;
uniform float u_lutSize;

// Stage 10: Effects uniforms: Vignette
uniform float u_vignetteAmount;
uniform float u_vignetteMidpoint;

// Split-view comparison: < 0 disabled, 0..1 shows original left of splitPos
uniform float u_splitPos;

float srgbToLinear(float c) {
    if (c <= 0.0) return 0.0;
    if (c >= 1.0) return 1.0;
    if (c <= 0.04045) return c / 12.92;
    return pow((c + 0.055) / 1.055, 2.4);
}

vec3 srgbToLinearVec(vec3 c) {
    return vec3(srgbToLinear(c.r), srgbToLinear(c.g), srgbToLinear(c.b));
}

float linearToSrgb(float c) {
    if (c <= 0.0) return 0.0;
    if (c >= 1.0) return 1.0;
    if (c <= 0.0031308) return 12.92 * c;
    return 1.055 * pow(c, 1.0 / 2.4) - 0.055;
}

vec3 linearToSrgbVec(vec3 c) {
    return vec3(linearToSrgb(c.r), linearToSrgb(c.g), linearToSrgb(c.b));
}

float getLuminance(vec3 rgb) {
    return dot(rgb, vec3(0.2126, 0.7152, 0.0722));
}

vec3 applyWhiteBalance(vec3 rgb, float temp, float tint) {
    if (temp == 0.0 && tint == 0.0) return rgb;
    float tempGain = exp(temp * 0.0085);
    float tintGain = exp(tint * 0.0085);
    vec3 outRgb = rgb;
    outRgb.r *= tempGain;
    outRgb.b /= tempGain;
    outRgb.r *= tintGain;
    outRgb.b *= tintGain;
    outRgb.g /= tintGain;
    return outRgb;
}

vec3 applyExposure(vec3 rgb, float ev) {
    if (ev == 0.0) return rgb;
    return rgb * pow(2.0, ev);
}

vec3 applyContrast(vec3 rgb, float contrast) {
    if (contrast == 0.0) return rgb;
    float factor = pow(2.0, contrast / 100.0);
    float mid = 0.18;
    return mid + (rgb - mid) * factor;
}

float toneMask(float y, int region) {
    if (region == 0) return 1.0 - smoothstep(0.05, 0.25, y);
    if (region == 1) return smoothstep(0.05, 0.25, y) * (1.0 - smoothstep(0.4, 0.6, y));
    if (region == 2) return smoothstep(0.4, 0.6, y) * (1.0 - smoothstep(0.75, 0.95, y));
    return smoothstep(0.75, 0.95, y);
}

vec3 applyToneAdjustments(vec3 rgb, float contrast, float highlights, float shadows, float whites, float blacks) {
    vec3 outRgb = rgb;
    if (contrast != 0.0) outRgb = applyContrast(outRgb, contrast);
    float y = getLuminance(outRgb);
    if (blacks != 0.0) outRgb = max(vec3(0.0), outRgb + vec3((blacks / 100.0) * 0.08 * toneMask(y, 0)));
    if (shadows != 0.0) outRgb *= (1.0 + (shadows / 100.0) * toneMask(y, 1));
    if (highlights != 0.0) outRgb *= (1.0 + (highlights / 100.0) * toneMask(y, 2));
    if (whites != 0.0) outRgb *= (1.0 + (whites / 100.0) * toneMask(y, 3));
    return max(outRgb, vec3(0.0));
}

vec3 applyVibranceSaturation(vec3 rgb, float vibrance, float saturation) {
    if (vibrance == 0.0 && saturation == 0.0) return rgb;
    float y = getLuminance(rgb);
    vec3 outRgb = rgb;
    if (saturation != 0.0) {
        float factor = 1.0 + saturation / 100.0;
        outRgb = y + (outRgb - y) * factor;
    }
    if (vibrance != 0.0) {
        float maxC = max(outRgb.r, max(outRgb.g, outRgb.b));
        float minC = min(outRgb.r, min(outRgb.g, outRgb.b));
        float sat = maxC > 0.0001 ? (maxC - minC) / maxC : 0.0;
        float boost = (vibrance / 100.0) * (1.0 - sat);
        if (boost != 0.0) outRgb = y + (outRgb - y) * (1.0 + boost);
    }
    return max(outRgb, vec3(0.0));
}

vec3 rgbToHslVec(vec3 rgb) {
    float r = rgb.r;
    float g = rgb.g;
    float b = rgb.b;
    float maxC = max(r, max(g, b));
    float minC = min(r, min(g, b));
    float delta = maxC - minC;
    float l = (maxC + minC) * 0.5;
    float h = 0.0;
    float s = 0.0;
    if (delta > 0.00001) {
        float denom = 1.0 - abs(2.0 * l - 1.0);
        s = denom > 0.00001 ? clamp(delta / denom, 0.0, 1.0) : 0.0;
        if (maxC == r) {
            h = mod((g - b) / delta, 6.0);
        } else if (maxC == g) {
            h = (b - r) / delta + 2.0;
        } else {
            h = (r - g) / delta + 4.0;
        }
        h = fract(h / 6.0);
    }
    return vec3(h, s, l);
}

vec3 hslToRgbVec(float h, float s, float l) {
    float hh = fract(h);
    float ss = clamp(s, 0.0, 1.0);
    float ll = clamp(l, 0.0, 1.0);
    float c = (1.0 - abs(2.0 * ll - 1.0)) * ss;
    float x = c * (1.0 - abs(mod(hh * 6.0, 2.0) - 1.0));
    float m = ll - c * 0.5;
    vec3 rgb = vec3(0.0);
    float h6 = hh * 6.0;
    if (h6 < 1.0) rgb = vec3(c, x, 0.0);
    else if (h6 < 2.0) rgb = vec3(x, c, 0.0);
    else if (h6 < 3.0) rgb = vec3(0.0, c, x);
    else if (h6 < 4.0) rgb = vec3(0.0, x, c);
    else if (h6 < 5.0) rgb = vec3(x, 0.0, c);
    else rgb = vec3(c, 0.0, x);
    return rgb + m;
}

vec3 applyHslGLSL(vec3 linearRgb, vec3 bands[8], bool hasHsl) {
    if (!hasHsl) return linearRgb;
    vec3 srgb = linearToSrgbVec(clamp(linearRgb, 0.0, 1.0));
    vec3 hsl = rgbToHslVec(srgb);
    if (hsl.y < 0.01) return linearRgb;

    float centers[8];
    centers[0] = 0.0;
    centers[1] = 30.0;
    centers[2] = 60.0;
    centers[3] = 120.0;
    centers[4] = 180.0;
    centers[5] = 240.0;
    centers[6] = 270.0;
    centers[7] = 300.0;

    float widths[8];
    widths[0] = 45.0;
    widths[1] = 35.0;
    widths[2] = 45.0;
    widths[3] = 60.0;
    widths[4] = 55.0;
    widths[5] = 55.0;
    widths[6] = 40.0;
    widths[7] = 45.0;

    float hDeg = hsl.x * 360.0;
    float hueDelta = 0.0;
    float satDelta = 0.0;
    float lumDelta = 0.0;

    for (int i = 0; i < 8; i++) {
        vec3 adj = bands[i];
        if (adj.x == 0.0 && adj.y == 0.0 && adj.z == 0.0) continue;
        float diff = abs(mod(hDeg - centers[i] + 540.0, 360.0) - 180.0);
        float halfW = widths[i];
        if (diff < halfW) {
            float w = cos((diff / halfW) * 1.5707963);
            w = w * w * smoothstep(0.01, 0.12, hsl.y);
            hueDelta += (adj.x / 100.0) * (30.0 / 360.0) * w;
            satDelta += (adj.y / 100.0) * w;
            lumDelta += (adj.z / 100.0) * 0.35 * w;
        }
    }

    float newH = fract(hsl.x + hueDelta);
    float newS = clamp(hsl.y * (1.0 + satDelta), 0.0, 1.0);
    float newL = clamp(hsl.z + lumDelta * hsl.z * (1.0 - hsl.z) * 2.5, 0.0, 1.0);
    vec3 outSrgb = hslToRgbVec(newH, newS, newL);
    return srgbToLinearVec(clamp(outSrgb, 0.0, 1.0));
}

float sampleCurve(sampler2D curve, float value) {
    float position = clamp(value, 0.0, 1.0) * 255.0;
    int lowerIndex = int(floor(position));
    int upperIndex = min(lowerIndex + 1, 255);
    float lowerValue = texelFetch(curve, ivec2(lowerIndex, 0), 0).r;
    float upperValue = texelFetch(curve, ivec2(upperIndex, 0), 0).r;
    return mix(lowerValue, upperValue, fract(position));
}

vec3 applyCurves(vec3 rgb, sampler2D master, sampler2D red, sampler2D green, sampler2D blue, bool hasRed, bool hasGreen, bool hasBlue) {
    vec3 outRgb = rgb;
    outRgb.r = sampleCurve(master, outRgb.r);
    outRgb.g = sampleCurve(master, outRgb.g);
    outRgb.b = sampleCurve(master, outRgb.b);
    if (hasRed) outRgb.r = sampleCurve(red, outRgb.r);
    if (hasGreen) outRgb.g = sampleCurve(green, outRgb.g);
    if (hasBlue) outRgb.b = sampleCurve(blue, outRgb.b);
    return outRgb;
}

vec3 applyWheelGLSL(vec3 rgb, vec3 wheel) {
    float hue = wheel.x / 360.0;
    float sat = wheel.y / 100.0;
    vec3 tint = hslToRgbVec(hue, 1.0, 0.5);
    float y = getLuminance(rgb);
    // Proportional color wheel tinting that preserves luminance & avoids milky blacks
    vec3 chromaShift = (tint - vec3(0.5)) * sat * (0.28 + 0.72 * y);
    vec3 mixed = max(vec3(0.0), rgb + chromaShift);
    float lumAdj = (wheel.z / 100.0) * 0.25;
    return max(vec3(0.0), mixed + lumAdj);
}

vec3 applyGradingGLSL(vec3 rgb, vec3 shadows, vec3 midtones, vec3 highlights, float blending, float balance) {
    if (shadows == vec3(0.0) && midtones == vec3(0.0) && highlights == vec3(0.0)) return rgb;
    float y = getLuminance(rgb);
    float blend = blending / 100.0;
    float bal = balance / 100.0;
    float shadowMax = clamp(0.32 + bal * 0.22, 0.05, 0.75);
    float highlightMin = clamp(0.68 + bal * 0.22, 0.25, 0.95);

    float shadowWeight = blend > 0.0 ? (1.0 - smoothstep(0.0, shadowMax + blend * 0.2, y)) : (y < shadowMax ? 1.0 : 0.0);
    float highlightWeight = blend > 0.0 ? smoothstep(max(0.0, highlightMin - blend * 0.2), 1.0, y) : (y > highlightMin ? 1.0 : 0.0);
    float midtoneWeight = max(0.0, 1.0 - shadowWeight - highlightWeight);

    vec3 outRgb = rgb;
    if (shadowWeight > 0.0 && shadows != vec3(0.0)) {
        vec3 sr = applyWheelGLSL(rgb, shadows);
        outRgb = mix(outRgb, sr, shadowWeight);
    }
    if (midtoneWeight > 0.0 && midtones != vec3(0.0)) {
        vec3 mr = applyWheelGLSL(rgb, midtones);
        outRgb = mix(outRgb, mr, midtoneWeight);
    }
    if (highlightWeight > 0.0 && highlights != vec3(0.0)) {
        vec3 hr = applyWheelGLSL(rgb, highlights);
        outRgb = mix(outRgb, hr, highlightWeight);
    }
    return outRgb;
}

vec3 applyLut3D(vec3 srgb, sampler3D lut, bool hasLut, float intensity, float lutSize) {
    if (!hasLut || intensity <= 0.0) return srgb;
    vec3 clamped = clamp(srgb, 0.0, 1.0);
    float size = max(lutSize, 2.0);
    vec3 coord = (vec3(0.5) + clamped * (size - 1.0)) / size;
    vec3 lutColor = texture(lut, coord).rgb;
    return mix(srgb, lutColor, intensity / 100.0);
}

vec3 applyVignetteGLSL(vec3 rgb, vec2 uv, float amount, float midpoint) {
    if (amount == 0.0) return rgb;
    vec2 d = uv - vec2(0.5);
    float dist = length(d) * 1.41421356;
    float mid = (midpoint / 100.0) * 0.75 + 0.1;
    float val = smoothstep(mid, mid + 0.5, dist);
    float factor = 1.0 - (amount / 100.0) * val;
    return clamp(rgb * factor, 0.0, 1.0);
}

void main() {
    if (v_texCoord.x < 0.0 || v_texCoord.x > 1.0 || v_texCoord.y < 0.0 || v_texCoord.y > 1.0) {
        fragColor = vec4(0.047, 0.047, 0.054, 1.0);
        return;
    }

    vec4 texColor = texture(u_image, v_texCoord);

    if (u_splitPos >= 0.0 && v_screenUv.x < u_splitPos) {
        fragColor = texColor;
        return;
    }

    vec3 linearRgb = srgbToLinearVec(texColor.rgb);

    linearRgb = applyWhiteBalance(linearRgb, u_temperature, u_tint);
    linearRgb = applyExposure(linearRgb, u_exposure);
    linearRgb = applyToneAdjustments(linearRgb, u_contrast, u_highlights, u_shadows, u_whites, u_blacks);
    linearRgb = applyVibranceSaturation(linearRgb, u_vibrance, u_saturation);
    linearRgb = applyHslGLSL(linearRgb, u_hslBands, u_hasHsl);
    linearRgb = applyGradingGLSL(linearRgb, u_gradingShadows, u_gradingMidtones, u_gradingHighlights, u_gradingBlending, u_gradingBalance);

    // Apply Curves & 3D LUT in perceptual sRGB display space (matches photographic .cube LUTs & standard tone curves)
    vec3 srgb = linearToSrgbVec(clamp(linearRgb, 0.0, 1.0));
    srgb = applyCurves(srgb, u_curveMaster, u_curveRed, u_curveGreen, u_curveBlue, u_hasCurveRed, u_hasCurveGreen, u_hasCurveBlue);
    srgb = applyLut3D(srgb, u_lut3d, u_hasLut, u_lutIntensity, u_lutSize);

    vec3 outLinear = srgbToLinearVec(clamp(srgb, 0.0, 1.0));
    outLinear = applyVignetteGLSL(outLinear, v_screenUv, u_vignetteAmount, u_vignetteMidpoint);

    vec3 finalRgb = linearToSrgbVec(clamp(outLinear, 0.0, 1.0));
    fragColor = vec4(clamp(finalRgb, 0.0, 1.0), texColor.a);
}
`

const POSITIONS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])
const TEX_COORDS = new Float32Array([0, 1, 1, 1, 0, 0, 1, 0])
const INDICES = new Uint16Array([0, 1, 2, 2, 1, 3])

const HSL_ORDER: HslBandName[] = [
  'red',
  'orange',
  'yellow',
  'green',
  'aqua',
  'blue',
  'purple',
  'magenta',
]

export interface UniformLocations {
  image: WebGLUniformLocation | null
  quadScale?: WebGLUniformLocation | null
  quadOffset?: WebGLUniformLocation | null
  splitPos?: WebGLUniformLocation | null
  cropX: WebGLUniformLocation | null
  cropY: WebGLUniformLocation | null
  cropWidth: WebGLUniformLocation | null
  cropHeight: WebGLUniformLocation | null
  cropAngle: WebGLUniformLocation | null
  cropRotate90: WebGLUniformLocation | null
  cropFlipH: WebGLUniformLocation | null
  cropFlipV: WebGLUniformLocation | null
  imageAspect?: WebGLUniformLocation | null
  temperature: WebGLUniformLocation | null
  tint: WebGLUniformLocation | null
  exposure: WebGLUniformLocation | null
  contrast: WebGLUniformLocation | null
  highlights: WebGLUniformLocation | null
  shadows: WebGLUniformLocation | null
  whites: WebGLUniformLocation | null
  blacks: WebGLUniformLocation | null
  saturation: WebGLUniformLocation | null
  vibrance: WebGLUniformLocation | null
  hslBands?: WebGLUniformLocation | null
  hasHsl?: WebGLUniformLocation | null
  curveMaster: WebGLUniformLocation | null
  curveRed: WebGLUniformLocation | null
  curveGreen: WebGLUniformLocation | null
  curveBlue: WebGLUniformLocation | null
  hasCurveRed: WebGLUniformLocation | null
  hasCurveGreen: WebGLUniformLocation | null
  hasCurveBlue: WebGLUniformLocation | null
  gradingShadows: WebGLUniformLocation | null
  gradingMidtones: WebGLUniformLocation | null
  gradingHighlights: WebGLUniformLocation | null
  gradingBlending: WebGLUniformLocation | null
  gradingBalance: WebGLUniformLocation | null
  lut3d: WebGLUniformLocation | null
  hasLut: WebGLUniformLocation | null
  lutIntensity: WebGLUniformLocation | null
  lutSize?: WebGLUniformLocation | null
  vignetteAmount: WebGLUniformLocation | null
  vignetteMidpoint: WebGLUniformLocation | null
}

export interface RendererContext {
  canvas: HTMLCanvasElement
  gl: WebGL2RenderingContext
  program: WebGLProgram
  vao: WebGLVertexArrayObject
  uniforms: UniformLocations
  imageWidth: number
  imageHeight: number
  lutTexture: WebGLTexture | null
  lutSize?: number
  imageTexture?: WebGLTexture | null
  curveTextures?: {
    master?: WebGLTexture | null
    red?: WebGLTexture | null
    green?: WebGLTexture | null
    blue?: WebGLTexture | null
  }
  buffers?: WebGLBuffer[]
  shaders?: WebGLShader[]
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  preserveDrawingBuffer = true
): RendererContext {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    preserveDrawingBuffer,
  })
  if (!gl) throw new Error('WebGL2 not supported')

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE)
  const program = createProgram(gl, vs, fs)

  const vao = gl.createVertexArray()!
  gl.bindVertexArray(vao)

  const posBuf = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf)
  gl.bufferData(gl.ARRAY_BUFFER, POSITIONS, gl.STATIC_DRAW)
  const posLoc = gl.getAttribLocation(program, 'a_position')
  gl.enableVertexAttribArray(posLoc)
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0)

  const texBuf = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, texBuf)
  gl.bufferData(gl.ARRAY_BUFFER, TEX_COORDS, gl.STATIC_DRAW)
  const texLoc = gl.getAttribLocation(program, 'a_texCoord')
  gl.enableVertexAttribArray(texLoc)
  gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0)

  const idxBuf = gl.createBuffer()!
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, INDICES, gl.STATIC_DRAW)

  gl.bindVertexArray(null)
  gl.useProgram(program)

  const uniforms: UniformLocations = {
    image: gl.getUniformLocation(program, 'u_image'),
    quadScale: gl.getUniformLocation(program, 'u_quadScale'),
    quadOffset: gl.getUniformLocation(program, 'u_quadOffset'),
    splitPos: gl.getUniformLocation(program, 'u_splitPos'),
    cropX: gl.getUniformLocation(program, 'u_cropX'),
    cropY: gl.getUniformLocation(program, 'u_cropY'),
    cropWidth: gl.getUniformLocation(program, 'u_cropWidth'),
    cropHeight: gl.getUniformLocation(program, 'u_cropHeight'),
    cropAngle: gl.getUniformLocation(program, 'u_cropAngle'),
    cropRotate90: gl.getUniformLocation(program, 'u_cropRotate90'),
    cropFlipH: gl.getUniformLocation(program, 'u_cropFlipH'),
    cropFlipV: gl.getUniformLocation(program, 'u_cropFlipV'),
    imageAspect: gl.getUniformLocation(program, 'u_imageAspect'),
    temperature: gl.getUniformLocation(program, 'u_temperature'),
    tint: gl.getUniformLocation(program, 'u_tint'),
    exposure: gl.getUniformLocation(program, 'u_exposure'),
    contrast: gl.getUniformLocation(program, 'u_contrast'),
    highlights: gl.getUniformLocation(program, 'u_highlights'),
    shadows: gl.getUniformLocation(program, 'u_shadows'),
    whites: gl.getUniformLocation(program, 'u_whites'),
    blacks: gl.getUniformLocation(program, 'u_blacks'),
    saturation: gl.getUniformLocation(program, 'u_saturation'),
    vibrance: gl.getUniformLocation(program, 'u_vibrance'),
    hslBands: gl.getUniformLocation(program, 'u_hslBands[0]'),
    hasHsl: gl.getUniformLocation(program, 'u_hasHsl'),
    curveMaster: gl.getUniformLocation(program, 'u_curveMaster'),
    curveRed: gl.getUniformLocation(program, 'u_curveRed'),
    curveGreen: gl.getUniformLocation(program, 'u_curveGreen'),
    curveBlue: gl.getUniformLocation(program, 'u_curveBlue'),
    hasCurveRed: gl.getUniformLocation(program, 'u_hasCurveRed'),
    hasCurveGreen: gl.getUniformLocation(program, 'u_hasCurveGreen'),
    hasCurveBlue: gl.getUniformLocation(program, 'u_hasCurveBlue'),
    gradingShadows: gl.getUniformLocation(program, 'u_gradingShadows'),
    gradingMidtones: gl.getUniformLocation(program, 'u_gradingMidtones'),
    gradingHighlights: gl.getUniformLocation(program, 'u_gradingHighlights'),
    gradingBlending: gl.getUniformLocation(program, 'u_gradingBlending'),
    gradingBalance: gl.getUniformLocation(program, 'u_gradingBalance'),
    lut3d: gl.getUniformLocation(program, 'u_lut3d'),
    hasLut: gl.getUniformLocation(program, 'u_hasLut'),
    lutIntensity: gl.getUniformLocation(program, 'u_lutIntensity'),
    lutSize: gl.getUniformLocation(program, 'u_lutSize'),
    vignetteAmount: gl.getUniformLocation(program, 'u_vignetteAmount'),
    vignetteMidpoint: gl.getUniformLocation(program, 'u_vignetteMidpoint'),
  }

  gl.uniform1i(uniforms.image, 0)
  gl.uniform1i(uniforms.curveMaster, 1)
  gl.uniform1i(uniforms.curveRed, 2)
  gl.uniform1i(uniforms.curveGreen, 3)
  gl.uniform1i(uniforms.curveBlue, 4)
  gl.uniform1i(uniforms.lut3d, 5)
  if (uniforms.lutSize) gl.uniform1f(uniforms.lutSize, 17)

  return {
    canvas,
    gl,
    program,
    vao,
    uniforms,
    imageWidth: 0,
    imageHeight: 0,
    lutTexture: null,
    lutSize: 17,
    imageTexture: null,
    curveTextures: {},
    buffers: [posBuf, texBuf, idxBuf],
    shaders: [vs, fs],
  }
}

export function disposeRenderer(renderer: RendererContext): void {
  const { gl } = renderer
  if (renderer.imageTexture) gl.deleteTexture(renderer.imageTexture)
  if (renderer.lutTexture) gl.deleteTexture(renderer.lutTexture)
  if (renderer.curveTextures) {
    Object.values(renderer.curveTextures).forEach((tex) => {
      if (tex) gl.deleteTexture(tex)
    })
  }
  renderer.buffers?.forEach((b) => gl.deleteBuffer(b))
  renderer.shaders?.forEach((s) => gl.deleteShader(s))
  gl.deleteVertexArray(renderer.vao)
  gl.deleteProgram(renderer.program)
}

export function resizeRenderer(renderer: RendererContext, width: number, height: number): void {
  renderer.canvas.width = Math.max(1, Math.round(width))
  renderer.canvas.height = Math.max(1, Math.round(height))
  renderer.gl.viewport(0, 0, renderer.canvas.width, renderer.canvas.height)
}

export function uploadTexture(renderer: RendererContext, image: ImageBitmap | HTMLImageElement): void {
  const { gl } = renderer
  gl.activeTexture(gl.TEXTURE0)
  if (!renderer.imageTexture) {
    renderer.imageTexture = gl.createTexture()
  }
  gl.bindTexture(gl.TEXTURE_2D, renderer.imageTexture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  renderer.imageWidth = image.width
  renderer.imageHeight = image.height
}

function upload2DLookup(
  gl: WebGL2RenderingContext,
  lut: Float32Array | null,
  textureUnit: number,
  hasCurveUniform: WebGLUniformLocation | null,
  existingTex?: WebGLTexture | null
): WebGLTexture | null {
  if (!lut) {
    if (hasCurveUniform) gl.uniform1i(hasCurveUniform, 0)
    return existingTex ?? null
  }

  gl.activeTexture(gl.TEXTURE0 + textureUnit)
  const tex = existingTex ?? gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 256, 1, 0, gl.RED, gl.FLOAT, lut)

  if (hasCurveUniform) gl.uniform1i(hasCurveUniform, 1)
  return tex
}

export function upload3DLutTexture(
  renderer: RendererContext,
  lut: Lut3D | null
): void {
  const { gl, program, uniforms } = renderer
  gl.useProgram(program)
  if (renderer.lutTexture) {
    gl.deleteTexture(renderer.lutTexture)
    renderer.lutTexture = null
  }

  if (!lut) {
    renderer.lutSize = 17
    gl.uniform1i(uniforms.hasLut, 0)
    return
  }

  gl.activeTexture(gl.TEXTURE5)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_3D, tex)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

  const hasFloatLinear =
    typeof gl.getExtension === 'function' && Boolean(gl.getExtension('OES_texture_float_linear'))

  if (hasFloatLinear) {
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGBA32F,
      lut.size,
      lut.size,
      lut.size,
      0,
      gl.RGBA,
      gl.FLOAT,
      lut.data
    )
  } else {
    const bytes = new Uint8Array(lut.data.length)
    for (let i = 0; i < lut.data.length; i++) {
      bytes[i] = Math.max(0, Math.min(255, Math.round(lut.data[i] * 255)))
    }
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.RGBA8,
      lut.size,
      lut.size,
      lut.size,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      bytes
    )
  }

  renderer.lutTexture = tex
  renderer.lutSize = lut.size
  gl.uniform1i(uniforms.hasLut, 1)
  if (uniforms.lutSize) gl.uniform1f(uniforms.lutSize, lut.size)
}

export function readPreviewPixels(
  renderer: RendererContext,
  rect?: { x: number; y: number; width: number; height: number }
): { pixels: Uint8Array; width: number; height: number } | Uint8Array {
  const { gl, canvas } = renderer
  if (!rect) {
    const width = canvas.width
    const height = canvas.height
    const pixels = new Uint8Array(width * height * 4)
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    return pixels
  }

  const rx = Math.max(0, Math.min(canvas.width - 1, Math.floor(rect.x)))
  const ryBottomUp = Math.max(
    0,
    Math.min(canvas.height - 1, Math.floor(canvas.height - (rect.y + rect.height)))
  )
  const rw = Math.max(1, Math.min(canvas.width - rx, Math.floor(rect.width)))
  const rh = Math.max(1, Math.min(canvas.height - ryBottomUp, Math.floor(rect.height)))
  const pixels = new Uint8Array(rw * rh * 4)
  gl.readPixels(rx, ryBottomUp, rw, rh, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  return { pixels, width: rw, height: rh }
}

export interface DrawOptions {
  hsl?: HslState
  quadScale?: [number, number]
  quadOffset?: [number, number]
  splitPos?: number
}

export function drawImage(
  renderer: RendererContext,
  basic: BasicAdjustments = defaults.basic,
  curves: Record<CurveChannel, CurvePoint[]> = defaults.curves,
  grading: GradingState = defaults.grading,
  lut: LutState = defaults.lut,
  effects: EffectsState = defaults.effects,
  crop: CropState = defaults.crop,
  options: DrawOptions = {}
): void {
  const { gl, program, vao, uniforms } = renderer
  gl.useProgram(program)
  gl.bindVertexArray(vao)

  if (renderer.imageTexture) {
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, renderer.imageTexture)
  }

  // Quad transform (aspect-ratio preserving viewport + zoom/pan)
  const [sx, sy] = options.quadScale ?? [1, 1]
  const [ox, oy] = options.quadOffset ?? [0, 0]
  if (uniforms.quadScale && gl.uniform2f) gl.uniform2f(uniforms.quadScale, sx, sy)
  if (uniforms.quadOffset && gl.uniform2f) gl.uniform2f(uniforms.quadOffset, ox, oy)
  if (uniforms.splitPos) gl.uniform1f(uniforms.splitPos, options.splitPos ?? -1.0)

  // Crop / Geometry (Stage 1)
  gl.uniform1f(uniforms.cropX, crop.x)
  gl.uniform1f(uniforms.cropY, crop.y)
  gl.uniform1f(uniforms.cropWidth, crop.width)
  gl.uniform1f(uniforms.cropHeight, crop.height)
  gl.uniform1f(uniforms.cropAngle, crop.angle)
  gl.uniform1f(uniforms.cropRotate90, crop.rotate90)
  gl.uniform1f(uniforms.cropFlipH, crop.flipH ? 1.0 : 0.0)
  gl.uniform1f(uniforms.cropFlipV, crop.flipV ? 1.0 : 0.0)
  if (uniforms.imageAspect) {
    const aspect =
      renderer.imageWidth > 0 && renderer.imageHeight > 0
        ? renderer.imageWidth / renderer.imageHeight
        : 1.5
    gl.uniform1f(uniforms.imageAspect, aspect)
  }

  // Basic adjustments
  gl.uniform1f(uniforms.temperature, basic.temperature)
  gl.uniform1f(uniforms.tint, basic.tint)
  gl.uniform1f(uniforms.exposure, basic.exposure)
  gl.uniform1f(uniforms.contrast, basic.contrast)
  gl.uniform1f(uniforms.highlights, basic.highlights)
  gl.uniform1f(uniforms.shadows, basic.shadows)
  gl.uniform1f(uniforms.whites, basic.whites)
  gl.uniform1f(uniforms.blacks, basic.blacks)
  gl.uniform1f(uniforms.saturation, basic.saturation)
  gl.uniform1f(uniforms.vibrance, basic.vibrance)

  // HSL (Stage 6)
  const hsl = options.hsl ?? defaults.hsl
  const hslFlat = new Float32Array(24)
  let hasHsl = false
  for (let i = 0; i < 8; i++) {
    const band = hsl[HSL_ORDER[i]]
    hslFlat[i * 3] = band.hue
    hslFlat[i * 3 + 1] = band.sat
    hslFlat[i * 3 + 2] = band.lum
    if (band.hue !== 0 || band.sat !== 0 || band.lum !== 0) {
      hasHsl = true
    }
  }
  if (uniforms.hslBands && gl.uniform3fv) gl.uniform3fv(uniforms.hslBands, hslFlat)
  if (uniforms.hasHsl) gl.uniform1i(uniforms.hasHsl, hasHsl ? 1 : 0)

  // Curves (Stage 7) — reuse persistent texture handles
  const { master, red, green, blue } = generateCurveLUTs(
    curves.master,
    curves.red,
    curves.green,
    curves.blue
  )

  renderer.curveTextures ??= {}
  renderer.curveTextures.master = upload2DLookup(
    gl,
    master,
    1,
    null,
    renderer.curveTextures.master
  )
  renderer.curveTextures.red = upload2DLookup(
    gl,
    red,
    2,
    uniforms.hasCurveRed,
    renderer.curveTextures.red
  )
  renderer.curveTextures.green = upload2DLookup(
    gl,
    green,
    3,
    uniforms.hasCurveGreen,
    renderer.curveTextures.green
  )
  renderer.curveTextures.blue = upload2DLookup(
    gl,
    blue,
    4,
    uniforms.hasCurveBlue,
    renderer.curveTextures.blue
  )

  // Grading (Stage 8)
  gl.uniform3f(
    uniforms.gradingShadows,
    grading.shadows.hue,
    grading.shadows.sat,
    grading.shadows.lum
  )
  gl.uniform3f(
    uniforms.gradingMidtones,
    grading.midtones.hue,
    grading.midtones.sat,
    grading.midtones.lum
  )
  gl.uniform3f(
    uniforms.gradingHighlights,
    grading.highlights.hue,
    grading.highlights.sat,
    grading.highlights.lum
  )
  gl.uniform1f(uniforms.gradingBlending, grading.blending)
  gl.uniform1f(uniforms.gradingBalance, grading.balance)

  // LUT (Stage 9)
  if (renderer.lutTexture) {
    gl.activeTexture(gl.TEXTURE5)
    gl.bindTexture(gl.TEXTURE_3D, renderer.lutTexture)
  }
  gl.uniform1i(uniforms.hasLut, renderer.lutTexture ? 1 : 0)
  if (uniforms.lutSize && gl.uniform1f) {
    gl.uniform1f(uniforms.lutSize, renderer.lutSize ?? 17)
  }
  gl.uniform1f(uniforms.lutIntensity, lut.intensity)

  // Effects (Stage 10: Vignette)
  gl.uniform1f(uniforms.vignetteAmount, effects.vignetteAmount)
  gl.uniform1f(uniforms.vignetteMidpoint, effects.vignetteMidpoint)

  gl.drawElements(gl.TRIANGLES, INDICES.length, gl.UNSIGNED_SHORT, 0)
  gl.bindVertexArray(null)
}

export function clearCanvas(renderer: RendererContext): void {
  const { gl } = renderer
  gl.clearColor(0.047, 0.047, 0.054, 1)
  gl.clear(gl.COLOR_BUFFER_BIT)
}

export interface ExportRenderOptions {
  format: 'jpeg' | 'png' | 'webp'
  quality: number // 0..1
  maxLongEdge: number | null
}

/**
 * Renders the full graded photo to an offscreen WebGL2 canvas at export resolution and encodes a Blob.
 */
export async function exportGradedImage(
  imageBitmap: ImageBitmap,
  editState: EditState,
  options: ExportRenderOptions
): Promise<Blob> {
  const { width, height } = computeExportDimensions(
    imageBitmap.width,
    imageBitmap.height,
    editState.crop,
    options.maxLongEdge
  )

  const offscreen = document.createElement('canvas')
  offscreen.width = width
  offscreen.height = height

  const renderer = createRenderer(offscreen, true)
  try {
    resizeRenderer(renderer, width, height)
    uploadTexture(renderer, imageBitmap)

    if (editState.lut.lutId) {
      try {
        const cube = await readLut(editState.lut.lutId)
        upload3DLutTexture(renderer, parseCube(cube))
      } catch {
        upload3DLutTexture(renderer, null)
      }
    } else {
      upload3DLutTexture(renderer, null)
    }

    clearCanvas(renderer)
    drawImage(
      renderer,
      editState.basic,
      editState.curves,
      editState.grading,
      editState.lut,
      editState.effects,
      editState.crop,
      { hsl: editState.hsl, quadScale: [1, 1], quadOffset: [0, 0], splitPos: -1 }
    )
    renderer.gl.finish()

    const mime =
      options.format === 'png'
        ? 'image/png'
        : options.format === 'webp'
          ? 'image/webp'
          : 'image/jpeg'

    let blob = await new Promise<Blob | null>((resolve) =>
      offscreen.toBlob(resolve, mime, options.format === 'png' ? undefined : options.quality)
    )

    if (!blob && options.format !== 'png') {
      blob = await new Promise<Blob | null>((resolve) =>
        offscreen.toBlob(resolve, 'image/png')
      )
    }

    if (!blob) {
      throw new Error('Failed to encode exported image')
    }
    return blob
  } finally {
    disposeRenderer(renderer)
  }
}

/**
 * Generates compact real-time data URL preview thumbnails for a list of LUT IDs using the open photo.
 */
export async function renderLutPreviewDataUrls(
  imageBitmap: ImageBitmap,
  lutIds: string[],
  thumbWidth = 144,
  thumbHeight = 96
): Promise<Record<string, string>> {
  const offscreen = document.createElement('canvas')
  offscreen.width = thumbWidth
  offscreen.height = thumbHeight
  const renderer = createRenderer(offscreen, true)
  const results: Record<string, string> = {}

  try {
    resizeRenderer(renderer, thumbWidth, thumbHeight)
    uploadTexture(renderer, imageBitmap)

    // Render "None (Original)" preview
    upload3DLutTexture(renderer, null)
    clearCanvas(renderer)
    drawImage(
      renderer,
      defaults.basic,
      defaults.curves,
      defaults.grading,
      defaults.lut,
      defaults.effects,
      defaults.crop,
      { quadScale: [1, 1], quadOffset: [0, 0], splitPos: -1 }
    )
    renderer.gl.finish()
    results[''] = offscreen.toDataURL('image/jpeg', 0.82)

    for (const lutId of lutIds) {
      try {
        const cube = await readLut(lutId)
        upload3DLutTexture(renderer, parseCube(cube))
        clearCanvas(renderer)
        drawImage(
          renderer,
          defaults.basic,
          defaults.curves,
          defaults.grading,
          { lutId, intensity: 100 },
          defaults.effects,
          defaults.crop,
          { quadScale: [1, 1], quadOffset: [0, 0], splitPos: -1 }
        )
        renderer.gl.finish()
        results[lutId] = offscreen.toDataURL('image/jpeg', 0.82)
      } catch {
        // Ignore single broken LUT thumbnail
      }
    }
  } finally {
    disposeRenderer(renderer)
  }

  return results
}
