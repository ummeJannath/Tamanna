// butterflies.js — extracted from the hero sketch (p5 instance mode).
//
// Usage inside your sketch:
//   let butterflies = [];
//   in setup():  butterflies = createButterflies(sketch);
//   in draw():   drawButterflies(sketch, butterflies, bugs);
//
// `bugs` is 0..1 — at 1 the butterflies are fully faded out (night).
// Pass 0 if you don't need the fade.

function createButterflies(sketch) {
  const count = sketch.windowWidth < 700 ? 4 : 10;
  const list = [];

  for (let i = 0; i < count; i++) {
    list.push({
      x: sketch.random(sketch.windowWidth),
      y: sketch.random(sketch.windowHeight * 0.6, sketch.windowHeight * 1),
      speed: sketch.random(2, 6), // flight speed
      offset: sketch.random(100), // noise offset for unique path
      flapOffset: sketch.random(300), // wing flap phase
      flapSpeed: sketch.random(60, 100), // how fast wings beat
      size: sketch.random(8, 16), // body + wing size
      col: sketch.color(
        // wing colour
        sketch.random([
          sketch.color(233, 108, 26), // orange
          sketch.color(233, 26, 78), // pink-red
        ]),
      ),
    });
  }
  return list;
}

function drawButterflies(sketch, butterflies, bugs = 0) {
  sketch.drawingContext.save();
  sketch.drawingContext.globalAlpha = 1 - bugs;

  for (let bf of butterflies) {
    if (bugs > 0.999) break;
    let t = sketch.frameCount * 0.006 * bf.speed;

    // wander path — noise drives x and y independently
    bf.x += (sketch.noise(bf.offset + t) - 0.5) * 3;
    bf.y += (sketch.noise(bf.offset + t + 50) - 0.5) * 1.5;

    // wrap around edges
    if (bf.x < -20) bf.x = sketch.windowWidth + 20;
    if (bf.x > sketch.windowWidth + 20) bf.x = -20;
    if (bf.y < 0) bf.y = sketch.windowHeight * 0.8;
    if (bf.y > sketch.windowHeight) bf.y = 10;

    // flap angle — cosine gives natural easing at top/bottom
    let flap = sketch.cos(
      (sketch.frameCount * bf.flapSpeed + bf.flapOffset) * 0.08,
    );
    let wingOpen = sketch.abs(flap); // 0 = closed, 1 = fully open

    sketch.push();
    sketch.translate(bf.x, bf.y);

    // tilt body slightly in direction of travel
    let drift = sketch.noise(bf.offset + t) - 0.5;
    sketch.rotate(drift * 0.4);

    for (let side of [-1, 1]) {
      sketch.push();
      sketch.scale(side, 1);

      let wx = bf.size * wingOpen * 1.2; // wing spread
      let wy = bf.size * 0.4;

      // upper wings — larger, main colour
      sketch.noStroke();
      sketch.fill(bf.col);
      sketch.beginShape();
      sketch.vertex(0, 0);
      sketch.bezierVertex(
        wx * 0.2,
        -wy * 1,
        wx * 0.8,
        -wy * 1.2,
        wx * 0.7,
        -wy * 1.3,
      );
      sketch.bezierVertex(wx * 0.6, wy * 0.5, wx * 0.2, wy * 0.2, 0, 0);
      sketch.endShape(sketch.CLOSE);

      // lower wings — smaller, slightly transparent
      sketch.fill(
        sketch.red(bf.col),
        sketch.green(bf.col),
        sketch.blue(bf.col),
        180,
      );
      sketch.beginShape();
      sketch.vertex(0, 0);
      sketch.bezierVertex(
        wx * 0.3,
        wy * 0.3,
        wx * 0.7,
        wy * 1,
        wx * 0.5,
        wy * 0.9,
      );
      sketch.bezierVertex(wx * 0.2, wy * 0.8, wx * 0.05, wy * 0.5, 0, 0);
      sketch.endShape(sketch.CLOSE);

      // wing veins
      sketch.strokeWeight(0.5);
      sketch.noFill();
      sketch.line(0, 0, wx * 0.7, -wy * 0.1);
      sketch.line(0, 0, wx * 0.5, wy * 0.6);
      sketch.pop();
    }

    // body
    sketch.noStroke();
    sketch.fill(40, 28, 15);
    sketch.ellipse(0, bf.size * 0.2, bf.size * 0.18, bf.size * 0.35);

    sketch.pop();
  }

  sketch.drawingContext.restore();
}
