//==============================================================================
// TeaMic — Space / Room
// Schroeder reverb: pre-delay, 4 damped comb filters, 2 allpass diffusers.
// Faithful Faust port of the original TeaMicSpace Cmajor processor.
//==============================================================================
import("stdfaust.lib");

declare name "TeaMicSpace";
declare description "Schroeder reverb with pre-delay, damped combs and allpass diffusers";

//------------------------------------------------------------------------------
// Endpoints, named exactly like the Cmajor patch so the app layer is unchanged.
//------------------------------------------------------------------------------
size        = hslider("size", 1, 0.3, 2, 0.01);
decay       = hslider("decay", 0.78, 0.2, 0.94, 0.01);
damping     = hslider("damping", 0.35, 0, 0.9, 0.01);
preDelayMs  = hslider("preDelayMs", 18, 0, 150, 1);
wetMix      = hslider("wetMix", 0.3, 0, 1, 0.01);
bypass      = hslider("bypass", 1, 0, 1, 1);

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------
clamp(x, lo, hi) = min(max(x, lo), hi);

pole(c, x) = fb ~ _ with { fb(y) = c * x + (1.0 - c) * y; };

// clampLength mirrors the original: at least 16 samples, at most maximum-1
clampLen(raw, maximum) = min(max(int(raw), 16), maximum - 1);

//------------------------------------------------------------------------------
// Geometry. The original scales the classic comb/allpass lengths by room size
// and by the ratio between the running rate and 44.1 kHz.
//------------------------------------------------------------------------------
rateScale = ma.SR / 44100.0;
total     = clamp(size, 0.3, 2.0) * rateScale;

c1 = clampLen(1116.0 * total, 2048);
c2 = clampLen(1188.0 * total, 2048);
c3 = clampLen(1277.0 * total, 2048);
c4 = clampLen(1356.0 * total, 2048);
a1 = clampLen(556.0 * total, 1024);
a2 = clampLen(441.0 * total, 1024);

preLength = clampLen(ma.SR * clamp(preDelayMs, 0.0, 150.0) / 1000.0, 4096);

//------------------------------------------------------------------------------
// One damped comb, in the canonical feedback idiom (as the library's lbcf):
// the delay line is the loop itself; the feedback path is a unity-DC one-pole
// whose coefficient is the damping, scaled by the decay.
//------------------------------------------------------------------------------
damp     = clamp(damping, 0.0, 0.9);
feedback = clamp(decay, 0.2, 0.94);

comb(L, x) = (+ : de.delay(2048, L)) ~ (*(1.0 - damp) : (+ ~ *(damp)) : *(feedback));

//------------------------------------------------------------------------------
// Schroeder allpass with gain 0.5, exactly as the original: the loop signal is
// the delay-line write value, read once per sample.
//------------------------------------------------------------------------------
allpass(L, x) = -x + (looped @ L)
with {
  looped = fb ~ _ with { fb(v) = x + 0.5 * (v @ L); };
};

//------------------------------------------------------------------------------
// Signal path: 4 parallel combs -> 2 series allpasses -> pre-delay -> mix.
//
// The pre-delay sits *after* the diffusers rather than before them. The wet
// chain is linear and time-invariant for a fixed parameter set, so shifting its
// input by D samples is exactly the same as shifting its output by D, and the
// two placements are audibly and numerically identical. This placement matters
// to the compiler: a variable-length delay feeding a feedback loop gets its
// slider optimised away by Faust 2.95, while after the loops it survives.
//------------------------------------------------------------------------------
mixCoef      = 1.0 - exp(-1.0 / (0.02 * ma.SR));
requestedMix = select2(bypass > 0.5, clamp(wetMix, 0.0, 1.0), 0.0);
currentMix   = pole(mixCoef, requestedMix);

process(x) = x + (diffused(x) - x) * currentMix
with {
  diffused = (comb(c1, x) + comb(c2, x)
            + comb(c3, x) + comb(c4, x)) * 0.25
             : allpass(a1)
             : allpass(a2)
             : de.delay(4096, preLength);
};
