//==============================================================================
// TeaMic — Clean (heritage chain)
// The SeaMic broadcast chain, rebuilt as a single TeaMic module:
// DC blocker -> smooth gate -> loudness follower -> soft limiter.
// Faithful Faust port of the original TeaMicClean Cmajor processor.
//==============================================================================
import("stdfaust.lib");

declare name "TeaMicClean";
declare description "DC blocker, smooth gate, loudness follower and soft limiter";

//------------------------------------------------------------------------------
// Endpoints, named exactly like the Cmajor patch so the app layer is unchanged.
//------------------------------------------------------------------------------
gateDb     = hslider("gateDb", -72, -72, -20, 0.5);
targetDb   = hslider("targetDb", -18, -36, -6, 0.5);
ceilingDb  = hslider("ceilingDb", -1, -12, 0, 0.1);
bypass     = hslider("bypass", 1, 0, 1, 1);

//------------------------------------------------------------------------------
// Helpers
//------------------------------------------------------------------------------
clamp(x, lo, hi) = min(max(x, lo), hi);

pole(c, x) = fb ~ _ with { fb(y) = c * x + (1.0 - c) * y; };

poleAR(att, rel, x) = fb ~ _
with {
  fb(y) = select2(x > y, att * x + (1.0 - att) * y, rel * x + (1.0 - rel) * y);
};

//------------------------------------------------------------------------------
// Time constants, exactly as the original
//------------------------------------------------------------------------------
dcCoef           = exp(-2.0 * ma.PI * 18.0 / ma.SR);
mixCoef          = 1.0 - exp(-1.0 / (0.010 * ma.SR));
gateAttackCoef   = 1.0 - exp(-1.0 / (0.003 * ma.SR));
gateReleaseCoef  = 1.0 - exp(-1.0 / (0.120 * ma.SR));
loudAttackCoef   = 1.0 - exp(-1.0 / (0.350 * ma.SR));
loudReleaseCoef  = 1.0 - exp(-1.0 / (0.700 * ma.SR));
gainSmoothingCoef = 1.0 - exp(-1.0 / (0.050 * ma.SR));

//------------------------------------------------------------------------------
// Signal path
//------------------------------------------------------------------------------
process(x) = x + (clipped - x) * wetMix
with {
  // --- DC blocking: y[n] = x[n] - x[n-1] + c*y[n-1] ----------------------
  // The feedback value arrives one sample late, which is exactly y[n-1].
  dcBlocked = fb ~ _ with { fb(y) = x - mem(x) + dcCoef * y; };

  // --- smooth gate -------------------------------------------------------
  // min() instead of select2: Faust 2.95 miscompiles a select2 whose condition
  // reads a feedback-loop output. min(env/threshold, 1) is the same function.
  threshold  = pow(10.0, clamp(gateDb, -72.0, -20.0) / 20.0);
  envelope   = poleAR(gateAttackCoef, gateReleaseCoef, abs(dcBlocked));
  gateTarget = min(envelope / (threshold + 0.0000001), 1.0);
  gateGain   = poleAR(gateAttackCoef, gateReleaseCoef, gateTarget);
  gated      = dcBlocked * (0.10 + 0.90 * gateGain);

  // --- loudness follower --------------------------------------------------
  // The wanted gain is blended by an indicator instead of select2 (same
  // miscompilation): at or below 0.00001 the follower reads silence and the
  // wanted gain relaxes back to unity, exactly as the original guard.
  targetLevel   = pow(10.0, clamp(targetDb, -36.0, -6.0) / 20.0);
  loudness      = poleAR(loudAttackCoef, loudReleaseCoef, abs(gated));
  trackedGain   = clamp(targetLevel / max(loudness, 0.00001), 0.25, 8.0);
  active        = min(loudness / 0.00001, 1.0);
  wantedGain    = 1.0 + (trackedGain - 1.0) * active;
  automaticGain = pole(gainSmoothingCoef, wantedGain);

  // --- soft limiter ---------------------------------------------------------
  ceilingLevel = pow(10.0, clamp(ceilingDb, -12.0, 0.0) / 20.0);
  limited      = gated * automaticGain;
  magnitude    = abs(limited);
  normalised   = magnitude / (magnitude + 0.35);
  limitedGain  = normalised / (magnitude + 0.0000001);
  clipped      = limited * min(limitedGain, 1.0) * ceilingLevel;

  // --- wet mix --------------------------------------------------------------
  wetMix = pole(mixCoef, select2(bypass > 0.5, 1.0, 0.0));
};
