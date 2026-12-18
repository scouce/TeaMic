//==============================================================================
// TeaMic — Machine / Robot voice
// Ring modulation + bit depth reduction + sample-rate reduction.
// Faithful Faust port of the original TeaMicRobot Cmajor processor.
//==============================================================================
import("stdfaust.lib");

declare name "TeaMicRobot";
declare description "Ring modulation with bitcrush and sample-rate reduction";

//------------------------------------------------------------------------------
// Endpoints, named exactly like the Cmajor patch so the app layer is unchanged.
//------------------------------------------------------------------------------
carrierHz   = hslider("carrierHz", 92, 20, 2400, 1);
crushBits   = hslider("crushBits", 16, 2, 16, 0.5);
downsample  = hslider("downsample", 1, 1, 32, 1);
wetMix      = hslider("wetMix", 1, 0, 1, 0.01);
bypass      = hslider("bypass", 1, 0, 1, 1);

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------
clamp(x, lo, hi) = min(max(x, lo), hi);
wrap(x)          = x - floor(x);

pole(c, x) = fb ~ _ with { fb(y) = c * x + (1.0 - c) * y; };

//------------------------------------------------------------------------------
// Carrier phase, free-running in [0, 1)
//------------------------------------------------------------------------------
carrierInc   = clamp(carrierHz, 20.0, 2400.0) / ma.SR;
carrierPhase = fb ~ _ with { fb(p) = wrap(carrierInc + p); };
carrier      = sin(2.0 * ma.PI * carrierPhase);

//------------------------------------------------------------------------------
// Sample-and-hold decimator: the counter wraps at 4096 like the original, and a
// fresh sample is taken whenever counter % holdLength == 0. Written as an
// indicator blend rather than ba.sAndH: the library helper is a select2 over a
// feedback loop, which Faust 2.95 miscompiles (see TeaMicPitch.dsp).
//------------------------------------------------------------------------------
holdCounter = fb ~ _ with { fb(c) = fmod(c + 1.0, 4096.0); };
holdLength  = max(int(clamp(downsample, 1.0, 32.0)), 1);
take        = (fmod(floor(holdCounter), holdLength) < 0.5);

//------------------------------------------------------------------------------
// Quantiser: levels = 2^bits * 0.5, centred rounding
//------------------------------------------------------------------------------
levels   = pow(2.0, clamp(crushBits, 2.0, 16.0)) * 0.5;

//------------------------------------------------------------------------------
// Wet path and mix (8 ms smoothing, as the original)
//------------------------------------------------------------------------------
mixCoef      = 1.0 - exp(-1.0 / (0.008 * ma.SR));
requestedMix = select2(bypass > 0.5, clamp(wetMix, 0.0, 1.0), 0.0);
currentMix   = pole(mixCoef, requestedMix);

process(x) = x + (crushed - x) * currentMix
with {
  modulated = x * carrier;
  // sample-and-hold as an indicator blend: held = take*modulated + (1-take)*held'
  held      = fb ~ _ with { fb(v) = modulated * take + v * (1.0 - take); };
  crushed   = floor(held * levels + 0.5) / levels;
};
