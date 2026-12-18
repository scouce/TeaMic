//==============================================================================
// TeaMic — Colour / Character
// Soft-clip drive, tilt EQ, telephone band-pass and a smooth downward gate.
// Faithful Faust port of the original TeaMicColor Cmajor processor.
//==============================================================================
import("stdfaust.lib");

declare name "TeaMicColor";
declare description "Soft-clip drive, tilt EQ, telephone band and smooth gate";

//------------------------------------------------------------------------------
// Endpoints, named exactly like the Cmajor patch so the app layer is unchanged.
//------------------------------------------------------------------------------
drive      = hslider("drive", 1, 1, 20, 0.1);
tilt       = hslider("tilt", 0, -1, 1, 0.01);
telephone  = hslider("telephone", 0, 0, 1, 0.01);
gateDb     = hslider("gateDb", -72, -72, -12, 0.5);
wetMix     = hslider("wetMix", 1, 0, 1, 0.01);
bypass    = hslider("bypass", 1, 0, 1, 1);

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------
clamp(x, lo, hi) = min(max(x, lo), hi);

pole(c, x) = fb ~ _ with { fb(y) = c * x + (1.0 - c) * y; };

// One-pole whose coefficient is chosen by direction, for followers
poleAR(att, rel, x) = fb ~ _
with {
  fb(y) = select2(x > y, att * x + (1.0 - att) * y, rel * x + (1.0 - rel) * y);
};

// Direct-form biquad
iir2(b0, b1, b2, a1, a2, x) = fb ~ _
with {
  fb(y) = b0 * x + b1 * mem(x) + b2 * mem(mem(x)) - a1 * y - a2 * mem(y);
};

//------------------------------------------------------------------------------
// Time constants, exactly as the original
//------------------------------------------------------------------------------
mixCoef         = 1.0 - exp(-1.0 / (0.008 * ma.SR));
tiltCoef        = 1.0 - exp(-2.0 * ma.PI * 700.0 / ma.SR);
bandLowCoef     = 1.0 - exp(-2.0 * ma.PI * 320.0 / ma.SR);
bandHighCoef    = 1.0 - exp(-2.0 * ma.PI * 3200.0 / ma.SR);
gateAttackCoef  = 1.0 - exp(-1.0 / (0.004 * ma.SR));
gateReleaseCoef = 1.0 - exp(-1.0 / (0.070 * ma.SR));

//------------------------------------------------------------------------------
// Telephone: RBJ band-pass, constant skirt gain, centre 1250 Hz, Q 0.85,
// then two cascaded one-poles (320 Hz, 3200 Hz) and 1.9x gain.
//------------------------------------------------------------------------------
telephoneBand(x) = bandOut
with {
  w0    = 2.0 * ma.PI * 1250.0 / ma.SR;
  alpha = sin(w0) / (2.0 * 0.85);
  a0    = 1.0 + alpha;
  b0    = alpha / a0;
  b2    = -alpha / a0;
  a1    = (-2.0 * cos(w0)) / a0;
  a2    = (1.0 - alpha) / a0;
  bandOut = iir2(b0, 0.0, b2, a1, a2, x);
};

//------------------------------------------------------------------------------
// Signal path
//------------------------------------------------------------------------------
process(x) = x + (gated - x) * currentMix
with {
  // --- soft saturation -----------------------------------------------
  driveAmount = clamp(drive, 1.0, 20.0);
  driven      = x * driveAmount;
  saturated   = driven / (1.0 + abs(driven) * 0.85);
  makeup      = 1.0 / (1.0 + (driveAmount - 1.0) * 0.22);
  shaped      = saturated * makeup;

  // --- tilt EQ: one-pole split at 700 Hz -----------------------------
  tiltAmount  = clamp(tilt, -1.0, 1.0);
  tiltLow     = pole(tiltCoef, shaped);
  tilted      = tiltLow * (1.0 - tiltAmount * 0.62)
              + (shaped - tiltLow) * (1.0 + tiltAmount * 0.62);

  // --- telephone band ---------------------------------------------------
  telephoneAmount = clamp(telephone, 0.0, 1.0);
  bandOut  = telephoneBand(tilted);
  bandLow  = pole(bandLowCoef, bandOut);
  bandHigh = pole(bandHighCoef, bandLow);
  coloured = tilted + (bandHigh * 1.9 - tilted) * telephoneAmount;

  // --- smooth downward gate ---------------------------------------------
  // min() instead of select2: Faust 2.95 miscompiles a select2 whose condition
  // reads the output of a feedback loop, and this target is derived from the
  // envelope follower. min(env/threshold, 1) is the same function.
  threshold = pow(10.0, clamp(gateDb, -72.0, -12.0) / 20.0);
  envelope  = poleAR(gateAttackCoef, gateReleaseCoef, abs(coloured));
  gateTarget = min(envelope / (threshold + 0.0000001), 1.0);
  gateGain  = poleAR(gateAttackCoef, gateReleaseCoef, gateTarget);
  gated     = coloured * (0.06 + 0.94 * gateGain);

  // --- wet mix ----------------------------------------------------------
  requestedMix = select2(bypass > 0.5, clamp(wetMix, 0.0, 1.0), 0.0);
  currentMix   = pole(mixCoef, requestedMix);
};
