// WebGL2 renderer for LumaEdit
// Renders images via the shader pipeline defined in TRD.md (stages 1-10)

import { compileShader, createProgram } from './shaders'
import {
  BasicAdjustments,
  GradingState,
  LutState,
  EffectsState,
  CurveChannel,
  CurvePoint,
  CropState,
} from '../types/edit'
import { defaults } from '../state/defaults'
import { generateCurveLUTs } from './curves'
import { Lut3D } from './lut'

const VERTEX_SHADER_SOURCE = `#version 300 es
in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_texCoord;

uniform float u_cropX;
uniform float u_cropY;
uniform float u_cropWidth;
uniform float u_cropHeight;
uniform float u_cropAngle;
uniform float u_cropRotate90;
uniform float u_cropFlipH;
uniform float u_cropFlipV;

void main() {
    vec2 uv = a_texCoord;
    if (u_cropFlipH > 0.5) uv.x = 1.0 - uv.x;
    if (u_cropFlipV > 0.5) uv.y = 1.0 - uv.y;

    float rot = mod(u_cropRotate90, 360.0);
    vec2 du = uv - vec2(0.5);
    if (abs(rot - 90.0) < 1.0) {
        uv = vec2(0.5 + du.y, 0.5 - du.x);
    } else if (abs(rot - 180.0) < 1.0) {
        uv = vec2(1.0 - uv.x, 1.0 - uv.y);
    } else if (abs(rot - 270.0) < 1.0) {
        uv = vec2(0.5 - du.y, 0.5 + du.x);
    }

    if (u_cropAngle != 0.0) {
        float rad = radians(u_cropAngle);
        float c = cos(rad);
        float s = sin(rad);
        vec2 d = uv - vec2(0.5);
        uv = vec2(0.5) + vec2(d.x * c - d.y * s, d.x * s + d.y * c);
    }

    v_texCoord = vec2(u_cropX, u_cropY) + uv * vec2(u_cropWidth, u_cropHeight);
    gl_Position = vec4(a_position, 0.0, 1.0);
}
`

const FRAGMENT_SHADER_SOURCE = `#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 v_texCoord;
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

// Curves
uniform sampler2D u_curveMaster;
uniform sampler2D u_curveRed;
uniform sampler2D u_curveGreen;
uniform sampler2D u_curveBlue;
uniform bool u_hasCurveRed;
uniform bool u_hasCurveGreen;
uniform bool u_hasCurveBlue;

// Grading uniforms
uniform vec3 u_gradingShadows;
uniform vec3 u_gradingMidtones;
uniform vec3 u_gradingHighlights;
uniform float u_gradingBlending;
uniform float u_gradingBalance;

// 3D LUT uniforms
uniform sampler3D u_lut3d;
uniform bool u_hasLut;
uniform float u_lutIntensity;

// Effects uniforms: Vignette
uniform float u_vignetteAmount;
uniform float u_vignetteMidpoint;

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
    float tempGain = exp(temp * 0.034657);
    float tintGain = exp(tint * 0.034657);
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
    float y = getLuminance(outRgb);
    if (contrast != 0.0) outRgb = applyContrast(outRgb, contrast);
    if (blacks != 0.0) outRgb *= (1.0 + (blacks / 100.0) * toneMask(y, 0));
    if (shadows != 0.0) outRgb *= (1.0 + (shadows / 100.0) * toneMask(y, 1));
    if (highlights != 0.0) outRgb *= (1.0 + (highlights / 100.0) * toneMask(y, 2));
    if (whites != 0.0) outRgb *= (1.0 + (whites / 100.0) * toneMask(y, 3));
    return outRgb;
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
        float sat = max(abs(outRgb.r - y), max(abs(outRgb.g - y), abs(outRgb.b - y)));
        float boost = (vibrance / 100.0) * (1.0 - sat);
        if (boost != 0.0) outRgb = y + (outRgb - y) * (1.0 + boost);
    }
    return outRgb;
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

vec3 hslToRgbVec(float h, float s, float l) {
    float c = (1.0 - abs(2.0 * l - 1.0)) * s;
    float x = c * (1.0 - abs(mod(h * 6.0, 2.0) - 1.0));
    float m = l - c * 0.5;
    vec3 rgb = vec3(0.0);
    float h6 = h * 6.0;
    if (h6 < 1.0) rgb = vec3(c, x, 0.0);
    else if (h6 < 2.0) rgb = vec3(x, c, 0.0);
    else if (h6 < 3.0) rgb = vec3(0.0, c, x);
    else if (h6 < 4.0) rgb = vec3(0.0, x, c);
    else if (h6 < 5.0) rgb = vec3(x, 0.0, c);
    else rgb = vec3(c, 0.0, x);
    return rgb + m;
}

vec3 applyWheelGLSL(vec3 rgb, vec3 wheel) {
    float hue = wheel.x / 360.0;
    float sat = wheel.y / 100.0;
    vec3 tint = hslToRgbVec(hue, 1.0, 0.5);
    vec3 mixed = rgb * (1.0 - sat) + tint * sat;
    float lumAdj = wheel.z / 100.0;
    return mixed + lumAdj;
}

vec3 applyGradingGLSL(vec3 rgb, vec3 shadows, vec3 midtones, vec3 highlights, float blending, float balance) {
    if (shadows == vec3(0.0) && midtones == vec3(0.0) && highlights == vec3(0.0)) return rgb;
    float y = getLuminance(rgb);
    float blend = blending / 100.0;
    float bal = balance / 100.0;
    float shadowMax = 0.3 + bal * 0.3;
    float highlightMin = 0.7 + bal * 0.3;

    float shadowWeight = blend > 0.0 ? (1.0 - smoothstep(0.0, shadowMax, y)) : (y < shadowMax ? 1.0 : 0.0);
    float highlightWeight = blend > 0.0 ? smoothstep(highlightMin, 1.0, y) : (y > highlightMin ? 1.0 : 0.0);
    float midtoneWeight = max(0.0, 1.0 - shadowWeight - highlightWeight);

    vec3 outRgb = rgb;
    if (shadowWeight > 0.0 && shadows != vec3(0.0)) {
        vec3 sr = applyWheelGLSL(rgb, shadows);
        outRgb = outRgb * (1.0 - shadowWeight) + sr * shadowWeight;
    }
    if (midtoneWeight > 0.0 && midtones != vec3(0.0)) {
        vec3 mr = applyWheelGLSL(rgb, midtones);
        outRgb = outRgb * (1.0 - midtoneWeight) + mr * midtoneWeight;
    }
    if (highlightWeight > 0.0 && highlights != vec3(0.0)) {
        vec3 hr = applyWheelGLSL(rgb, highlights);
        outRgb = outRgb * (1.0 - highlightWeight) + hr * highlightWeight;
    }
    return outRgb;
}

vec3 applyLut3D(vec3 rgb, sampler3D lut, bool hasLut, float intensity) {
    if (!hasLut || intensity <= 0.0) return rgb;
    vec3 lutColor = texture(lut, rgb).rgb;
    return mix(rgb, lutColor, intensity / 100.0);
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
    vec4 texColor = texture(u_image, v_texCoord);
    vec3 linearRgb = srgbToLinearVec(texColor.rgb);

    linearRgb = applyWhiteBalance(linearRgb, u_temperature, u_tint);
    linearRgb = applyExposure(linearRgb, u_exposure);
    linearRgb = applyToneAdjustments(linearRgb, u_contrast, u_highlights, u_shadows, u_whites, u_blacks);
    linearRgb = applyVibranceSaturation(linearRgb, u_vibrance, u_saturation);
    linearRgb = applyCurves(linearRgb, u_curveMaster, u_curveRed, u_curveGreen, u_curveBlue, u_hasCurveRed, u_hasCurveGreen, u_hasCurveBlue);
    linearRgb = applyGradingGLSL(linearRgb, u_gradingShadows, u_gradingMidtones, u_gradingHighlights, u_gradingBlending, u_gradingBalance);
    linearRgb = applyLut3D(linearRgb, u_lut3d, u_hasLut, u_lutIntensity);
    linearRgb = applyVignetteGLSL(linearRgb, v_texCoord, u_vignetteAmount, u_vignetteMidpoint);

    vec3 finalRgb = linearToSrgbVec(linearRgb);
    fragColor = vec4(clamp(finalRgb, 0.0, 1.0), texColor.a);
}
`

const POSITIONS = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])
const TEX_COORDS = new Float32Array([0, 1, 1, 1, 0, 0, 1, 0])
const INDICES = new Uint16Array([0, 1, 2, 2, 1, 3])

export interface UniformLocations {
  image: WebGLUniformLocation | null
  cropX: WebGLUniformLocation | null
  cropY: WebGLUniformLocation | null
  cropWidth: WebGLUniformLocation | null
  cropHeight: WebGLUniformLocation | null
  cropAngle: WebGLUniformLocation | null
  cropRotate90: WebGLUniformLocation | null
  cropFlipH: WebGLUniformLocation | null
  cropFlipV: WebGLUniformLocation | null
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
}

export function createRenderer(canvas: HTMLCanvasElement): RendererContext {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false })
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
    cropX: gl.getUniformLocation(program, 'u_cropX'),
    cropY: gl.getUniformLocation(program, 'u_cropY'),
    cropWidth: gl.getUniformLocation(program, 'u_cropWidth'),
    cropHeight: gl.getUniformLocation(program, 'u_cropHeight'),
    cropAngle: gl.getUniformLocation(program, 'u_cropAngle'),
    cropRotate90: gl.getUniformLocation(program, 'u_cropRotate90'),
    cropFlipH: gl.getUniformLocation(program, 'u_cropFlipH'),
    cropFlipV: gl.getUniformLocation(program, 'u_cropFlipV'),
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
    vignetteAmount: gl.getUniformLocation(program, 'u_vignetteAmount'),
    vignetteMidpoint: gl.getUniformLocation(program, 'u_vignetteMidpoint'),
  }

  gl.uniform1i(uniforms.image, 0)
  gl.uniform1i(uniforms.curveMaster, 1)
  gl.uniform1i(uniforms.curveRed, 2)
  gl.uniform1i(uniforms.curveGreen, 3)
  gl.uniform1i(uniforms.curveBlue, 4)
  gl.uniform1i(uniforms.lut3d, 5)

  return {
    canvas,
    gl,
    program,
    vao,
    uniforms,
    imageWidth: 0,
    imageHeight: 0,
    lutTexture: null,
  }
}

export function resizeRenderer(renderer: RendererContext, width: number, height: number): void {
  renderer.canvas.width = width
  renderer.canvas.height = height
  renderer.gl.viewport(0, 0, width, height)
}

export function uploadTexture(renderer: RendererContext, image: ImageBitmap | HTMLImageElement): void {
  const { gl } = renderer
  gl.activeTexture(gl.TEXTURE0)
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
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
  hasCurveUniform: WebGLUniformLocation | null
): WebGLTexture | null {
  if (!lut) {
    if (hasCurveUniform) gl.uniform1i(hasCurveUniform, 0)
    return null
  }

  gl.activeTexture(gl.TEXTURE0 + textureUnit)
  const tex = gl.createTexture()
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
  const { gl, uniforms } = renderer
  if (renderer.lutTexture) {
    gl.deleteTexture(renderer.lutTexture)
    renderer.lutTexture = null
  }

  if (!lut) {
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

  renderer.lutTexture = tex
  gl.uniform1i(uniforms.hasLut, 1)
}

export function readPreviewPixels(renderer: RendererContext): Uint8Array {
  const { gl, canvas } = renderer
  const width = canvas.width
  const height = canvas.height
  const pixels = new Uint8Array(width * height * 4)
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  return pixels
}

export function drawImage(
  renderer: RendererContext,
  basic: BasicAdjustments = defaults.basic,
  curves: Record<CurveChannel, CurvePoint[]> = defaults.curves,
  grading: GradingState = defaults.grading,
  lut: LutState = defaults.lut,
  effects: EffectsState = defaults.effects,
  crop: CropState = defaults.crop
): void {
  const { gl, program, vao, uniforms } = renderer
  gl.useProgram(program)
  gl.bindVertexArray(vao)

  // Crop / Geometry (Stage 1)
  gl.uniform1f(uniforms.cropX, crop.x)
  gl.uniform1f(uniforms.cropY, crop.y)
  gl.uniform1f(uniforms.cropWidth, crop.width)
  gl.uniform1f(uniforms.cropHeight, crop.height)
  gl.uniform1f(uniforms.cropAngle, crop.angle)
  gl.uniform1f(uniforms.cropRotate90, crop.rotate90)
  gl.uniform1f(uniforms.cropFlipH, crop.flipH ? 1.0 : 0.0)
  gl.uniform1f(uniforms.cropFlipV, crop.flipV ? 1.0 : 0.0)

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

  // Curves
  const { master, red, green, blue } = generateCurveLUTs(
    curves.master,
    curves.red,
    curves.green,
    curves.blue
  )

  upload2DLookup(gl, master, 1, null)
  upload2DLookup(gl, red, 2, uniforms.hasCurveRed)
  upload2DLookup(gl, green, 3, uniforms.hasCurveGreen)
  upload2DLookup(gl, blue, 4, uniforms.hasCurveBlue)

  // Grading
  gl.uniform3f(uniforms.gradingShadows, grading.shadows.hue, grading.shadows.sat, grading.shadows.lum)
  gl.uniform3f(uniforms.gradingMidtones, grading.midtones.hue, grading.midtones.sat, grading.midtones.lum)
  gl.uniform3f(uniforms.gradingHighlights, grading.highlights.hue, grading.highlights.sat, grading.highlights.lum)
  gl.uniform1f(uniforms.gradingBlending, grading.blending)
  gl.uniform1f(uniforms.gradingBalance, grading.balance)

  // LUT
  gl.uniform1f(uniforms.lutIntensity, lut.intensity)

  // Effects (Vignette)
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
