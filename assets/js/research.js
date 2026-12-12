(() => {
  "use strict";

  const { sin, cos, PI } = Math;
  const tau = 2 * PI;
  const blue = "#315477", midnight = "#091f37";
  const red = "var(--color-accent)";

  function add(parent, name, attrs = {}) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }

  function line(parent, width, opacity, stroke = blue) {
    const path = add(parent, "path", { stroke, "stroke-width": width, "stroke-opacity": opacity });
    return d => path.setAttribute("d", d);
  }

  // Fit a quadratic through each consecutive triple, sharing the endpoints.
  function curve(points, precision) {
    const round = x => Math.round(x * precision) / precision;
    let d = "M" + round(points[0]) + " " + round(points[1]) + "Q";
    for (let i = 0; i < points.length - 2; i += 4) {
      const x = 2 * points[i + 2] - .5 * (points[i] + points[i + 4]);
      const y = 2 * points[i + 3] - .5 * (points[i + 1] + points[i + 5]);
      d += round(x) + " " + round(y) + " " + round(points[i + 4]) + " " + round(points[i + 5]) + " ";
    }
    return d;
  }

  function lens(svg) {
    const E = 40, count = 14, samples = 96;
    const group = add(svg, "g");
    const rings = Array.from({ length: count }, (_, j) => {
      const u = j / (count - 1);
      return {
        radius: 22 + 5.45 * j, amplitude: 4.65 * sin(PI * u), lag: tau * u,
        outer: line(group, .86, .74), inner: line(group, .76, .48)
      };
    });
    add(svg, "circle", { r: 32, fill: midnight });
    add(svg, "circle", { r: E, stroke: red, "stroke-width": 1.42 });

    // Concentrate samples near the narrow ends and reuse them for all rings.
    const rays = Array.from({ length: samples }, (_, i) => {
      const t = tau * i / samples;
      const theta = Math.atan2(.48 * sin(t), cos(t));
      return { theta, c: cos(theta), s: sin(theta), scale: 0, shift: 0, angle: 0 };
    });
    const outer = new Float64Array(2 * samples + 2);
    const inner = new Float64Array(2 * samples + 2);

    return phase => {
      const tilt = .235 + .084 * cos(phase), offset = 1.15 + 1.6 * sin(phase);
      for (const ray of rays) {
        const v = ray.s / tilt, f = 1 / Math.sqrt(ray.c * ray.c + v * v);
        ray.angle = 2 * (ray.theta - phase);
        ray.scale = f * (1 + .058 * sin(ray.angle));
        ray.shift = offset * v * f * f / tilt;
      }
      for (const ring of rings) {
        for (let i = 0; i < samples; i++) {
          const r = rays[i];
          // Solve the point-mass lens equation β = θ − E²/θ for both images.
          const beta = (ring.radius + ring.amplitude * sin(r.angle + ring.lag)) * r.scale + r.shift;
          const pos = .5 * (beta + Math.sqrt(beta * beta + 4 * E * E)), neg = beta - pos;
          outer[2 * i] = r.c * pos;
          outer[2 * i + 1] = r.s * pos;
          inner[2 * i] = r.c * neg;
          inner[2 * i + 1] = r.s * neg;
        }
        outer.copyWithin(2 * samples, 0, 2);
        inner.copyWithin(2 * samples, 0, 2);
        ring.outer(curve(outer, 100) + "Z");
        ring.inner(curve(inner, 100) + "Z");
      }
      group.setAttribute("transform", "rotate(" + (-12 + 2.6 * sin(phase)) + ")");
    };
  }

  function kernel(svg) {
    const count = 21;
    const links = line(svg, .7, .42), spines = line(svg, 1.15, 1, midnight);
    const dot = (r, fill = midnight) => add(svg, "circle", {
      r, fill, stroke: "var(--color-background)", "stroke-width": .7
    });
    const fan = Array.from({ length: count }, () => add(svg, "path", { stroke: red, "stroke-width": 1.05 }));
    const inputs = Array.from({ length: count }, () => dot(2.15));
    const outputs = Array.from({ length: count }, () => dot(2.15));
    const target = dot(4, red);
    const point = (x, y) => Math.round(x * 10) / 10 + " " + Math.round(y * 10) / 10;
    const move = (node, xy) => node.setAttribute("transform", "translate(" + point(...xy) + ")");
    const thread = ([x, y], [u, v]) =>
      "M" + point(x, y) + "C" + point(x + 49, y - 7) + " " + point(u - 49, v + 7) + " " + point(u, v);
    const samples = new Float64Array(66);
    function spine(position) {
      for (let i = 0; i <= 32; i++) samples.set(position(i / 32), 2 * i);
      return curve(samples, 10);
    }

    return phase => {
      const input = t => [-85 + 17 * sin(tau * t - .85) + 6 * cos(phase), 116 * (t - .5) + 8];
      const output = t => [84 + 14 * cos(tau * t - .45) + 5 * sin(phase), 116 * (t - .5) - 8];
      const x = .5 + .38 * sin(phase - .6), focus = output(x);
      let d = "";
      for (let j = 0; j < count; j++) {
        const t = j / (count - 1), start = input(t);
        move(inputs[j], start);
        move(outputs[j], output(t));
        for (let k = j - 4; k <= j + 4; k += 4) {
          if (k >= 0 && k < count) d += thread(start, output(k / (count - 1)));
        }
        // The red fan samples a Gaussian kernel at the moving output x.
        fan[j].setAttribute("d", thread(start, focus));
        fan[j].setAttribute("opacity", (.93 * Math.exp(-11 * (t - x) ** 2)).toFixed(2));
      }
      links(d);
      spines(spine(input) + spine(output));
      move(target, focus);
    };
  }

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const interval = 1000 / 30, period = 20000 / 1.3;
  const figures = new Map();
  let frame, previous, deadline;

  function tick(time) {
    frame = requestAnimationFrame(tick);
    if (time + .5 < deadline) return;
    const step = (time - previous) * tau / period;
    previous = time;
    deadline += interval;
    if (deadline <= time) deadline = time + interval;
    for (const figure of figures.values()) {
      if (!figure.visible || figure.paused) continue;
      figure.phase = (figure.phase + step) % tau;
      figure.draw(figure.phase);
    }
  }

  function schedule() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    for (const figure of figures.values()) {
      if (figure.visible && !figure.paused) {
        previous = performance.now();
        deadline = previous + interval;
        frame = requestAnimationFrame(tick);
        break;
      }
    }
  }

  const observer = "IntersectionObserver" in window && new IntersectionObserver(entries => {
    for (const entry of entries) figures.get(entry.target).visible = entry.isIntersecting;
    schedule();
  });

  for (const button of document.querySelectorAll(".research-figure")) {
    const draw = { lens, kernel }[button.dataset.figure](button.querySelector("svg"));
    const figure = { draw, phase: 0, paused: motion.matches, visible: !observer };
    figures.set(button, figure);
    function updateLabel() {
      const action = figure.paused ? "Play" : "Pause";
      button.title = action + " " + button.dataset.label + " animation";
      button.setAttribute("aria-label", button.title);
    }
    button.addEventListener("click", () => {
      figure.paused = !figure.paused;
      updateLabel();
      schedule();
    });
    motion.addEventListener("change", () => {
      figure.paused = motion.matches;
      updateLabel();
      schedule();
    });
    updateLabel();
    draw(0);
    button.hidden = false;
    if (observer) observer.observe(button);
  }
  document.addEventListener("visibilitychange", schedule);
  schedule();
})();
