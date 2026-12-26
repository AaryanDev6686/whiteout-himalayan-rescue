varying direction : vec3<f32>;
uniform clock : f32;
uniform storm : f32;
uniform daylight : f32;
uniform sunDirection : vec3<f32>;
fn hash21(p : vec2<f32>) -> f32 {
  return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453);
}
fn noise2(p : vec2<f32>) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (vec2<f32>(3.0) - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2<f32>(1.0, 0.0)), u.x),
             mix(hash21(i + vec2<f32>(0.0, 1.0)), hash21(i + vec2<f32>(1.0)), u.x), u.y);
}
@fragment
fn main(input : FragmentInputs) -> FragmentOutputs {
  let d = normalize(fragmentInputs.direction);
  let sun = normalize(uniforms.sunDirection);
  let mu = max(dot(d, sun), 0.0);
  let h = clamp(d.y * 1.8, 0.0, 1.0);
  var col = mix(vec3<f32>(0.64, 0.75, 0.80), vec3<f32>(0.13, 0.30, 0.46), pow(h, 0.65));
  col += vec3<f32>(1.0, 0.73, 0.45) * (pow(mu, 28.0) * 0.20 + smoothstep(0.9993, 0.9997, mu) * 0.8) * uniforms.daylight;
  let q = d.xz / max(d.y + 0.18, 0.08) * 1.7 + vec2<f32>(uniforms.clock * 0.007, 0.0);
  let clouds = noise2(q) * 0.55 + noise2(q * 2.1) * 0.28 + noise2(q * 4.3) * 0.17;
  let opacity = smoothstep(0.43 - uniforms.storm * 0.16, 0.79, clouds) * smoothstep(0.01, 0.24, d.y);
  col = mix(col, mix(vec3<f32>(0.78, 0.82, 0.83), vec3<f32>(0.36, 0.44, 0.50), uniforms.storm), opacity * 0.78);
  col = mix(col * vec3<f32>(0.055, 0.085, 0.15), col, uniforms.daylight);
  fragmentOutputs.color = vec4<f32>(pow(max(col, vec3<f32>(0.0)), vec3<f32>(0.4545)), 1.0);
}
