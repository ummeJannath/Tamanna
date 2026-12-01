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
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var MAX_SPEED = 92;     // px/sec cruising speed
    var HOVER_SPEED = 32;   // px/sec while circling near a flower
    var MAX_FORCE = 300;    // px/sec^2 -- how sharply it can steer; lower = wider, lazier curves
    var ARRIVE_RADIUS = 42;
    var ROT_SMOOTH = 6;     // per-second turn rate toward the real heading
    var HOVER_CHANCE = 0.55;

    var pos = null, vel = { x: 0, y: 0 }, rot = 180; // 180 = sprite's own rest heading (faces left)
    var target = { x: 0, y: 0 };
    var targetIsFlower = false;
    var mode = 'seek'; // 'seek' | 'hover'
    var hoverCenter = null;
    var hoverUntil = 0;
    var lastT = null;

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

    function angleDiffDeg(from, to){
      var d = (to - from) % 360;
      if(d > 180) d -= 360;
      if(d < -180) d += 360;
      return d;
    }

    function frame(t){
      requestAnimationFrame(frame);
      if(bee.offsetParent === null){ lastT = null; return; } // hidden (mobile breakpoint) -- do no work
      var size = bedSize();
      if(pos === null){
        pos = { x: size.w * 0.82, y: 6 };
        pickTarget();
      }
      if(lastT === null){ lastT = t; return; }
      var dt = Math.min((t - lastT) / 1000, 0.05);
      lastT = t;

      if(mode === 'hover' && t > hoverUntil){ mode = 'seek'; pickTarget(); }

      var dx = target.x - pos.x, dy = target.y - pos.y;
      var dist = Math.hypot(dx, dy) || 0.0001;

      if(mode === 'seek' && dist < ARRIVE_RADIUS){
        if(targetIsFlower && Math.random() < HOVER_CHANCE){
          mode = 'hover';
          hoverCenter = { x: pos.x, y: pos.y };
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
      } else {
        var cruiseSpeed = dist < ARRIVE_RADIUS * 2 ? MAX_SPEED * 0.6 : MAX_SPEED;
        desired = { x: dx / dist * cruiseSpeed, y: dy / dist * cruiseSpeed };
      }

      // steer: accelerate velocity toward the desired vector, capped -- this is what
      // produces curved, physically-plausible paths instead of straight-line snapping
      var steerX = desired.x - vel.x, steerY = desired.y - vel.y;
      var steerLen = Math.hypot(steerX, steerY) || 0.0001;
      var maxStep = MAX_FORCE * dt;
      if(steerLen > maxStep){ steerX = steerX / steerLen * maxStep; steerY = steerY / steerLen * maxStep; }
      vel.x += steerX; vel.y += steerY;
      var speed = Math.hypot(vel.x, vel.y);
      var capSpeed = mode === 'hover' ? HOVER_SPEED : MAX_SPEED;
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

    if('IntersectionObserver' in window){
      var seen = false;
      var io = new IntersectionObserver(function(entries){
        entries.forEach(function(entry){
          if(entry.isIntersecting && !seen){ seen = true; requestAnimationFrame(frame); }
        });
      }, { threshold: 0.01 });
      io.observe(bed);
    } else {
      requestAnimationFrame(frame);
    }
  })();

})();
