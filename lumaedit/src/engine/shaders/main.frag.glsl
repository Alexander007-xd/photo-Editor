#version 300 es
precision highp float;
precision highp sampler3D;

in vec2 v_texCoord;
out vec4 fragColor;

uniform sampler2D u_image;

// Basic adjustments uniforms
uniform float u_temperature; // -100..100
uniform float u_tint;        // -100..100
uniform float u_exposure;    // -5..5
uniform float u_contrast;    // -100..100
uniform float u_highlights;  // -100..100
uniform float u_shadows;     // -100..100
uniform float u_whites;      // -100..100
uniform float u_blacks;      // -100..100
uniform float u_saturation;  // -100..100
uniform float u_vibrance;    // -100..100

// Curves: 4 channel LUT textures (master, red, green, blue) as 256x1 sampler2D
uniform sampler2D u_curveMaster;
uniform sampler2D u_curveRed;
uniform sampler2D u_curveGreen;
uniform sampler2D u_curveBlue;
uniform bool u_hasCurveRed;
uniform bool u_hasCurveGreen;
uniform bool u_hasCurveBlue;

// Grading uniforms: vec3(hue 0..360, sat 0..100, lum -100..100)
uniform vec3 u_gradingShadows;
uniform vec3 u_gradingMidtones;
uniform vec3 u_gradingHighlights;
uniform float u_gradingBlending; // 0..100, default 50
uniform float u_gradingBalance;  // -100..100, default 0

// 3D LUT uniforms
uniform sampler3D u_lut3d;
uniform bool u_hasLut;
uniform float u_lutIntensity; // 0..100

// Effects uniforms: Stage 10 Vignette
uniform float u_vignetteAmount;   // -100..100
uniform float u_vignetteMidpoint; // 0..100

// sRGB to Linear
float srgbToLinear(float c) {
    if (c <= 0.0) return 0.0;
    if (c >= 1.0) return 1.0;
    if (c <= 0.04045) return c / 12.92;
    return pow((c + 0.055) / 1.055, 2.4);
}

vec3 srgbToLinearVec(vec3 c) {
    return vec3(srgbToLinear(c.r), srgbToLinear(c.g), srgbToLinear(c.b));
}

// Linear to sRGB
float linearToSrgb(float c) {
    if (c <= 0.0) return 0.0;
    if (c >= 1.0) return 1.0;
    if (c <= 0.0031308) return 12.92 * c;
    return 1.055 * pow(c, 1.0 / 2.4) - 0.055;
}

vec3 linearToSrgbVec(vec3 c) {
    return vec3(linearToSrgb(c.r), linearToSrgb(c.g), linearToSrgb(c.b));
}

// Luminance (Rec. 709)
float getLuminance(vec3 rgb) {
    return dot(rgb, vec3(0.2126, 0.7152, 0.0722));
}

// Stage 2: White Balance
vec3 applyWhiteBalance(vec3 rgb, float temp, float tint) {
    if (temp == 0.0 && tint == 0.0) return rgb;

    float tempGain = exp(temp * 0.034657);
    float tintGain = exp(tint * 0.034657);

    vec3 outRgb = rgb;
    outRgb.r *= tempGain;
    outRgb.b /= tempGain;

    float magentaGain = tintGain;
    outRgb.r *= magentaGain;
    outRgb.b *= magentaGain;
    outRgb.g /= tintGain;

    return outRgb;
}

// Stage 3: Exposure
vec3 applyExposure(vec3 rgb, float ev) {
    if (ev == 0.0) return rgb;
    return rgb * pow(2.0, ev);
}

// Stage 4: Contrast & Tone Regions
vec3 applyContrast(vec3 rgb, float contrast) {
    if (contrast == 0.0) return rgb;
    float factor = pow(2.0, contrast / 100.0);
    float mid = 0.18;
    return mid + (rgb - mid) * factor;
}

float toneMask(float y, int region) {
    if (region == 0) {
        return 1.0 - smoothstep(0.05, 0.25, y);
    } else if (region == 1) {
        return smoothstep(0.05, 0.25, y) * (1.0 - smoothstep(0.4, 0.6, y));
    } else if (region == 2) {
        return smoothstep(0.4, 0.6, y) * (1.0 - smoothstep(0.75, 0.95, y));
    } else {
        return smoothstep(0.75, 0.95, y);
    }
}

vec3 applyToneAdjustments(vec3 rgb, float contrast, float highlights, float shadows, float whites, float blacks) {
    vec3 outRgb = rgb;
    float y = getLuminance(outRgb);

    if (contrast != 0.0) {
        outRgb = applyContrast(outRgb, contrast);
    }

    if (blacks != 0.0) {
        float mask = toneMask(y, 0);
        outRgb *= (1.0 + (blacks / 100.0) * mask);
    }
    if (shadows != 0.0) {
        float mask = toneMask(y, 1);
        outRgb *= (1.0 + (shadows / 100.0) * mask);
    }
    if (highlights != 0.0) {
        float mask = toneMask(y, 2);
        outRgb *= (1.0 + (highlights / 100.0) * mask);
    }
    if (whites != 0.0) {
        float mask = toneMask(y, 3);
        outRgb *= (1.0 + (whites / 100.0) * mask);
    }

    return outRgb;
}

// Stage 5: Vibrance & Saturation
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
        if (boost != 0.0) {
            outRgb = y + (outRgb - y) * (1.0 + boost);
        }
    }

    return outRgb;
}

// Stage 7: Curves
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

// Stage 8: Colour Grading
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

// Stage 9: 3D LUT
vec3 applyLut3D(vec3 rgb, sampler3D lut, bool hasLut, float intensity) {
    if (!hasLut || intensity <= 0.0) return rgb;
    vec3 lutColor = texture(lut, rgb).rgb;
    return mix(rgb, lutColor, intensity / 100.0);
}

// Stage 10: Vignette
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

    // 1. Convert from sRGB to Linear
    vec3 linearRgb = srgbToLinearVec(texColor.rgb);

    // 2. White Balance
    linearRgb = applyWhiteBalance(linearRgb, u_temperature, u_tint);

    // 3. Exposure
    linearRgb = applyExposure(linearRgb, u_exposure);

    // 4. Contrast & Tone Regions
    linearRgb = applyToneAdjustments(linearRgb, u_contrast, u_highlights, u_shadows, u_whites, u_blacks);

    // 5. Vibrance & Saturation
    linearRgb = applyVibranceSaturation(linearRgb, u_vibrance, u_saturation);

    // 7. Curves
    linearRgb = applyCurves(linearRgb, u_curveMaster, u_curveRed, u_curveGreen, u_curveBlue, u_hasCurveRed, u_hasCurveGreen, u_hasCurveBlue);

    // 8. Colour Grading
    linearRgb = applyGradingGLSL(linearRgb, u_gradingShadows, u_gradingMidtones, u_gradingHighlights, u_gradingBlending, u_gradingBalance);

    // 9. 3D LUT
    linearRgb = applyLut3D(linearRgb, u_lut3d, u_hasLut, u_lutIntensity);

    // 10. Vignette
    linearRgb = applyVignetteGLSL(linearRgb, v_texCoord, u_vignetteAmount, u_vignetteMidpoint);

    // Convert back from Linear to sRGB
    vec3 finalRgb = linearToSrgbVec(linearRgb);

    fragColor = vec4(clamp(finalRgb, 0.0, 1.0), texColor.a);
}
