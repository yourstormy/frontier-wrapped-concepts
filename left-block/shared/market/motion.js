// Shared by the replay, scroll-linked artwork and interactive previews.
window.FTMotion = (() => {
  'use strict';
  // Integral of smoothstep. The velocity ramps join the cruise with
  // zero acceleration. Evaluating by position keeps a scrub reversible.
  const ramp = (u) => u * u * u * (1 - 0.5 * u);
  function travel(t, enter = 0.27, leave = 0.32) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const speed = 1 / (1 - (enter + leave) / 2);
    if (t < enter) return enter * speed * ramp(t / enter);
    if (t > 1 - leave) return 1 - leave * speed * ramp((1 - t) / leave);
    return (t - enter / 2) * speed;
  }
  const settle = (t) => travel(t, 0.19, 0.62);
  // Independent of refresh rate. Each channel retains its velocity
  // when a pointer reverses direction or moves on to another target.
  function follower() {
    let velocity = 0;
    return (value, target, seconds, rate, instant = false) => {
      const error = value - target;
      if (instant || (Math.abs(error) < 0.0001 && Math.abs(velocity) < 0.001)) {
        velocity = 0;
        return target;
      }
      const decay = Math.exp(-rate * seconds);
      const drift = (velocity + rate * error) * seconds;
      velocity = (velocity - rate * drift) * decay;
      return target + (error + drift) * decay;
    };
  }
  return { ramp, travel, settle, follower };
})();
