(function(){
  "use strict";

  var menuBtn = document.getElementById('menuBtn');
  var panel = document.getElementById('mobilePanel');
  function closeMenu(){
    panel.classList.remove('open');
    menuBtn.setAttribute('aria-expanded','false');
    menuBtn.innerHTML = '<svg><use href="#i-menu"/></svg>';
  }
  function openMenu(){
    panel.classList.add('open');
    menuBtn.setAttribute('aria-expanded','true');
    menuBtn.innerHTML = '<svg><use href="#i-close"/></svg>';
  }
  menuBtn.addEventListener('click', function(){
    panel.classList.contains('open') ? closeMenu() : openMenu();
  });
  panel.querySelectorAll('a').forEach(function(a){ a.addEventListener('click', closeMenu); });
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape') closeMenu(); });

  var header = document.querySelector('header');
  var ticking = false;
  function updateHeaderGlass(){
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  }

  function onScrollFrame(){
    updateHeaderGlass();
    ticking = false;
  }
  window.addEventListener('scroll', function(){
    if(!ticking){ requestAnimationFrame(onScrollFrame); ticking = true; }
  }, { passive:true });
  onScrollFrame();

  /* ---------- Garden bee: steering-based flight (curved paths, always nose-first) ---------- */
  (function(){
    var bed = document.getElementById('gardenBed');
    var bee = document.getElementById('gardenBee');
    var flowersWrap = bed ? bed.querySelector('.garden-flowers') : null;
    if(!bed || !bee || !flowersWrap) return;
    var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    var MAX_SPEED = 92;     // px/sec cruising speed
    var HOVER_SPEED = 32;   // px/sec while circling near a flower
    var CURSOR_SPEED = 155; // px/sec while catching up with the mouse
    var MAX_FORCE = 300;    // px/sec^2 -- how sharply it can steer; lower = wider, lazier curves
    var ARRIVE_RADIUS = 42;
    var ROT_SMOOTH = 6;     // per-second turn rate toward the real heading
    var HOVER_CHANCE = 0.55;

    var pos = null, vel = { x: 0, y: 0 }, rot = 180; // 180 = sprite's own rest heading (faces left)
    var target = { x: 0, y: 0 };
    var targetIsFlower = false;
    var mode = 'seek'; // seek a waypoint, hover at a flower, circle the mouse, or return to a flower
    var hoverCenter = null;
    var hoverUntil = 0;
    var lastT = null;
    var pointer = null;
    var orbitAngle = 0;
    var garden = bed.closest('.garden');
    var inView = false;
    var frameId = null;

    function bedSize(){
      var r = bed.getBoundingClientRect();
      return { w: r.width, h: r.height };
    }

    function flowerTargets(){
      var size = bedSize();
      var bedRect = bed.getBoundingClientRect();
      return Array.prototype.slice.call(flowersWrap.querySelectorAll('img')).filter(function(f){
        return getComputedStyle(f).display !== 'none';
      }).map(function(f){
        var fr = f.getBoundingClientRect();
        return {
          x: clamp(fr.left + fr.width / 2 - bedRect.left, 12, size.w - 12),
          y: clamp(fr.top - bedRect.top + fr.height * 0.22, 10, size.h - 20)
        };
      });
    }

    function clamp(v, min, max){ return v < min ? min : v > max ? max : v; }

    function pickTarget(){
      var size = bedSize();
      var pts = flowerTargets();
      if(pts.length && Math.random() < 0.62){
        target = pts[Math.floor(Math.random() * pts.length)];
        targetIsFlower = true;
      } else {
        // a free waypoint well above the flowers -- the up/down travel "through the garden"
        target = { x: Math.random() * size.w, y: Math.random() * (size.h * 0.5) };
        targetIsFlower = false;
      }
    }

    function returnToFlowers(){
      if(mode !== 'cursor') return;
      mode = 'seek';
      var nearest = flowerTargets().sort(function(a, b){
        return Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y);
      })[0];
      if(nearest){
        target = nearest;
        targetIsFlower = true;
        mode = 'return';
      } else {
        pickTarget();
      }
    }

    function clearPointer(){
      pointer = null;
      returnToFlowers();
    }

    garden.addEventListener('pointermove', function(event){
      if(event.pointerType === 'mouse' && !reducedMotion.matches){
        pointer = { x: event.clientX, y: event.clientY };
      }
    }, { passive:true });
    garden.addEventListener('pointerleave', clearPointer);
    garden.addEventListener('pointercancel', clearPointer);
    window.addEventListener('blur', clearPointer);

    function updateCursorTarget(rect, dt){
      if(!pointer) return;
      // Convert the pointer to the same coordinates as the sprite's top-left.
      var x = pointer.x - rect.left - bee.offsetWidth / 2;
      var y = pointer.y - rect.top - bee.offsetHeight / 2;
      var distance = Math.hypot(x - pos.x, y - pos.y);
      if(mode !== 'cursor' && distance < 100){
        mode = 'cursor';
        orbitAngle = Math.atan2(pos.y - y, pos.x - x);
      }
      if(mode !== 'cursor') return;
      if(distance > 185){
        returnToFlowers();
        return;
      }
      orbitAngle += dt * 2.5;
      target.x = clamp(x + Math.cos(orbitAngle) * 36, 10, rect.width - bee.offsetWidth - 5);
      target.y = clamp(y - 9 + Math.sin(orbitAngle) * 20, 10, rect.height * .82);
    }

    function angleDiffDeg(from, to){
      var d = (to - from) % 360;
      if(d > 180) d -= 360;
      if(d < -180) d += 360;
      return d;
    }

    function frame(t){
      frameId = requestAnimationFrame(frame);
      if(bee.offsetParent === null){ lastT = null; return; } // hidden (mobile breakpoint) -- do no work
      var rect = bed.getBoundingClientRect();
      var size = { w:rect.width, h:rect.height };
      if(pos === null){
        pos = { x: size.w * 0.82, y: 6 };
        pickTarget();
      }
      if(lastT === null){ lastT = t; return; }
      var dt = Math.min((t - lastT) / 1000, 0.05);
      lastT = t;

      updateCursorTarget(rect, dt);
      if(mode === 'hover' && t > hoverUntil){ mode = 'seek'; pickTarget(); }

      var dx = target.x - pos.x, dy = target.y - pos.y;
      var dist = Math.hypot(dx, dy) || 0.0001;

      if((mode === 'seek' || mode === 'return') && dist < ARRIVE_RADIUS){
        if(mode === 'return' || (targetIsFlower && Math.random() < HOVER_CHANCE)){
          mode = 'hover';
          hoverCenter = { x: target.x, y: target.y };
          hoverUntil = t + 900 + Math.random() * 1500;
        } else {
          pickTarget();
        }
      }

      var desired;
      if(mode === 'hover'){
        // gentle wandering orbit, never a hard stop -- keeps the bee feeling alive while "parked"
        var tt = t * 0.0017;
        var ox = hoverCenter.x + Math.sin(tt * 1.7) * 11;
        var oy = hoverCenter.y + Math.cos(tt * 1.3) * 8;
        var hx = ox - pos.x, hy = oy - pos.y;
        var hd = Math.hypot(hx, hy) || 0.0001;
        desired = { x: hx / hd * HOVER_SPEED, y: hy / hd * HOVER_SPEED };
      } else if(mode === 'cursor'){
        var approach = Math.min(CURSOR_SPEED / dist, 6);
        desired = { x: dx * approach, y: dy * approach };
      } else {
        var cruiseSpeed = dist < ARRIVE_RADIUS * 2 ? MAX_SPEED * 0.6 : MAX_SPEED;
        desired = { x: dx / dist * cruiseSpeed, y: dy / dist * cruiseSpeed };
      }

      // steer: accelerate velocity toward the desired vector, capped -- this is what
      // produces curved, physically-plausible paths instead of straight-line snapping
      var steerX = desired.x - vel.x, steerY = desired.y - vel.y;
      var steerLen = Math.hypot(steerX, steerY) || 0.0001;
      var maxStep = (mode === 'cursor' ? 480 : MAX_FORCE) * dt;
      if(steerLen > maxStep){ steerX = steerX / steerLen * maxStep; steerY = steerY / steerLen * maxStep; }
      vel.x += steerX; vel.y += steerY;
      var speed = Math.hypot(vel.x, vel.y);
      var capSpeed = mode === 'hover' ? HOVER_SPEED : MAX_SPEED;
      if(mode === 'cursor') capSpeed = CURSOR_SPEED;
      if(speed > capSpeed){ vel.x = vel.x / speed * capSpeed; vel.y = vel.y / speed * capSpeed; speed = capSpeed; }

      pos.x += vel.x * dt;
      pos.y += vel.y * dt;

      // soft walls so the bee stays in the bed and above the ground clutter
      var m = 10, floor = size.h * 0.82;
      if(pos.x < m){ pos.x = m; vel.x = Math.abs(vel.x); }
      if(pos.x > size.w - m){ pos.x = size.w - m; vel.x = -Math.abs(vel.x); }
      if(pos.y < m){ pos.y = m; vel.y = Math.abs(vel.y); }
      if(pos.y > floor){ pos.y = floor; vel.y = -Math.abs(vel.y); }

      // heading always derives from real velocity -- never inverted, never flipped,
      // only ever eased toward wherever the bee is actually travelling
      if(speed > 2){
        var targetRot = Math.atan2(vel.y, vel.x) * (180 / Math.PI) + 180; // +180: sprite's rest pose faces left
        rot += angleDiffDeg(rot, targetRot) * Math.min(dt * ROT_SMOOTH, 1);
      }

      bee.style.transform = 'translate(' + pos.x.toFixed(1) + 'px,' + pos.y.toFixed(1) + 'px) rotate(' + rot.toFixed(1) + 'deg)';
    }

    function syncFlight(){
      if(inView && !document.hidden && !reducedMotion.matches){
        if(frameId === null) frameId = requestAnimationFrame(frame);
      } else {
        cancelAnimationFrame(frameId);
        frameId = null;
        lastT = null;
        clearPointer();
      }
    }
    document.addEventListener('visibilitychange', syncFlight);
    reducedMotion.addEventListener('change', syncFlight);
    if('IntersectionObserver' in window){
      var io = new IntersectionObserver(function(entries){
        inView = entries[entries.length - 1].isIntersecting;
        syncFlight();
      }, { threshold: 0.01 });
      io.observe(bed);
    } else {
      inView = true;
      syncFlight();
    }
  })();

})();
