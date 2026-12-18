//==============================================================================
// TeaMic — Pitch & Formant shifter
// Grain-based dual-tap pitch shifter + 3-band formant emphasis (RBJ peaking EQ).
// Faithful Faust port of the original TeaMicPitch Cmajor processor.
// Mono in / mono out.
//==============================================================================
import("stdfaust.lib");

declare name "TeaMicPitch";
declare description "Grain-based dual-tap pitch shifter with 3-band formant emphasis";

//------------------------------------------------------------------------------
// Endpoints, named exactly like the Cmajor patch so the app layer is unchanged.
//------------------------------------------------------------------------------
pitchSemitones    = hslider("pitchSemitones", 0, -12, 12, 0.1);
formantSemitones  = hslider("formantSemitones", 0, -12, 12, 0.1);
wetMix            = hslider("wetMix", 1, 0, 1, 0.01);
bypass            = hslider("bypass", 1, 0, 1, 1);

//------------------------------------------------------------------------------
// Small helpers
//------------------------------------------------------------------------------
clamp(x, lo, hi) = min(max(x, lo), hi);
wrap(x)          = x - floor(x);

// One-pole smoother: y[n] = (1-c)*x[n] + c*y[n-1]
pole(c, x) = fb ~ _ with { fb(y) = c * x + (1.0 - c) * y; };

// Direct-form biquad: y[n] = b0*x[n] + b1*x[n-1] + b2*x[n-2] - a1*y[n-1] - a2*y[n-2]
// (the feedback value y arrives one sample late, so a1 sees y[n-1] and mem(y) is y[n-2])
iir2(b0, b1, b2, a1, a2, x) = fb ~ _
with {
  fb(y) = b0 * x + b1 * mem(x) + b2 * mem(mem(x)) - a1 * y - a2 * mem(y);
};

//------------------------------------------------------------------------------
// Granular dual-tap shifter (identical to the Cmajor grain engine)
//------------------------------------------------------------------------------
pitchRatio   = pow(2.0, clamp(pitchSemitones, -12.0, 12.0) / 12.0);
grainLength  = min(0.055 * ma.SR, 3400.0);
grainStep    = (1.0 - pitchRatio) / grainLength;

grainPhase = fb ~ _ with { fb(p) = wrap(grainStep + p); };
phase2     = wrap(grainPhase + 0.5);

tapDelay1 = grainLength * (1.0 + grainPhase);
tapDelay2 = grainLength * (1.0 + phase2);
tapGain1  = sin(ma.PI * grainPhase);
tapGain2  = sin(ma.PI * phase2);

granular(x) = x + (taps(x) - x) * grainActive
with {
  // Written as an indicator blend rather than select2: Faust 2.95 miscompiles
  // select2 when a branch reads a variable-length delay, silently returning
  // the other branch (the shifter would pass everything through unshifted).
  grainActive = (abs(pitchRatio - 1.0) > 0.0005);
  taps(x) = de.fdelay(8192, tapDelay1, x) * tapGain1 * tapGain1
         + de.fdelay(8192, tapDelay2, x) * tapGain2 * tapGain2;
};

//------------------------------------------------------------------------------
// Formant emphasis: three RBJ peaking sections (Q 1.15, +11 dB) whose centre
// frequencies track the formant ratio, blended in by the formant amount.
//------------------------------------------------------------------------------
formantRatio  = pow(2.0, clamp(formantSemitones, -12.0, 12.0) / 12.0);
formantAmount = min(abs(clamp(formantSemitones, -12.0, 12.0)) / 6.0, 1.0);

rbjPeaking(f, x) = iir2(pb0, pb1, pb2, pa1, pa2, x)
with {
  A     = pow(10.0, 11.0 / 40.0);      // +11 dB
  w0    = 2.0 * ma.PI * f / ma.SR;
  alpha = sin(w0) / (2.0 * 1.15);      // Q = 1.15
  a0    = 1.0 + alpha / A;
  pb0   = (1.0 + alpha * A) / a0;
  pb1   = (-2.0 * cos(w0)) / a0;
  pb2   = (1.0 - alpha * A) / a0;
  pa1   = (-2.0 * cos(w0)) / a0;
  pa2   = (1.0 - alpha / A) / a0;
};

formantCentre(i) = select3(i, 520.0, 1480.0, 2600.0);
formantFreq(i)   = clamp(formantCentre(i) * formantRatio, 120.0, 0.42 * ma.SR);

formant(x) = select2(formantAmount > 0.01, x, x + (shaped - x) * formantAmount)
with {
  shaped = rbjPeaking(formantFreq(3),
             rbjPeaking(formantFreq(2),
               rbjPeaking(formantFreq(1), x)));
};

//------------------------------------------------------------------------------
// Wet/dry with the original 8 ms smoothing
//------------------------------------------------------------------------------
mixCoef     = 1.0 - exp(-1.0 / (0.008 * ma.SR));
requestedMix = select2(bypass > 0.5, clamp(wetMix, 0.0, 1.0), 0.0);
currentMix  = pole(mixCoef, requestedMix);

process(x) = x + (formant(granular(x)) - x) * currentMix;
