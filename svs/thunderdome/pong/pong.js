(() => {
  "use strict";
  const get = id => document.getElementById(id);
  const stage = get("pong-stage"), table = get("pong-table"), ball = get("pong-ball");
  const aimMark = get("pong-aim-mark"), aimGuide = get("pong-aim-guide"), aimInput = get("pong-aim");
  const shoot = get("pong-shoot"), reset = get("pong-reset"), fill = get("pong-power-fill");
  const call = get("pong-call"), status = get("pong-status");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const key = "svs-thunderdome-pong-v1";
  const cups = [
    {x:242,y:123,p:70},{x:320,y:123,p:70},{x:398,y:123,p:70},
    {x:280,y:191,p:55},{x:360,y:191,p:55},{x:320,y:259,p:40}
  ].map((cup,i) => ({...cup,el:get("pong-cup-"+i),inPlay:true}));
  let best = null, attempts, makes, aiming, power, began, frame, phase, chargeSource;
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isSafeInteger(saved) && saved >= 6) best = saved;
  } catch {}
  function setBall(x,y,scale=1) {
    ball.setAttribute("transform","translate("+x+" "+y+") scale("+scale+")");
  }
  function setAim(x) {
    aiming = Math.round(Math.max(177,Math.min(463,x)));
    aimInput.value = aiming;
    aimGuide.setAttribute("d","M320 405 L"+aiming+" 286 L"+aiming+" 96");
    aimMark.setAttribute("x1",aiming-9);
    aimMark.setAttribute("x2",aiming+9);
    if (phase === "charging") setPower(power);
  }
  function setPower(p) {
    power = p;
    fill.style.width = p+"%";
    const y = Math.max(78,Math.min(355,259-(p-40)*68/15));
    aimMark.setAttribute("y1",y);
    aimMark.setAttribute("y2",y);
    aimMark.style.opacity = phase === "charging" ? 1 : 0;
  }
  function score() {
    get("pong-cups-left").textContent = 6-makes;
    get("pong-attempts").textContent = attempts;
    get("pong-best").textContent = best === null ? "–" : best;
    get("pong-record-unit").textContent = best === null ? "No clear yet" : "Shots to clear";
  }
  function setPhase(next) {
    phase = next;
    stage.dataset.phase = phase;
    // Keep keyboard focus while a shot is in flight.
    shoot.setAttribute("aria-disabled",String(phase === "flight" || phase === "won"));
    shoot.textContent = ({
      ready:"Hold to shoot",charging:"Release to shoot",flight:"Ball in the air…",won:"Rack cleared!"
    })[phase];
  }
  function rack() {
    cancelAnimationFrame(frame);
    chargeSource = null;
    attempts = makes = 0;
    for (const cup of cups) {
      cup.inPlay = true;
      cup.el.classList.remove("sunk","final-cup");
    }
    stage.classList.remove("main-event","cleared");
    call.textContent = "";
    setPhase("ready");
    setAim(320);
    setPower(0);
    setBall(320,405);
    score();
    status.textContent = "The rack is set. Six cups stand between you and glory.";
  }
  function tick(now) {
    if (phase !== "charging") return;
    const cycle = ((now-began)/15) % 200;
    setPower(cycle<=100 ? cycle : 200-cycle);
    frame = requestAnimationFrame(tick);
  }
  function start(source) {
    if (phase !== "ready") return false;
    chargeSource = source;
    setPhase("charging");
    began = performance.now();
    frame = requestAnimationFrame(tick);
    return true;
  }
  function cancelCharge() {
    if (phase !== "charging") return;
    cancelAnimationFrame(frame);
    chargeSource = null;
    setPhase("ready");
    setPower(0);
  }
  function fire(source) {
    if (phase !== "charging" || source !== chargeSource) return;
    cancelAnimationFrame(frame);
    chargeSource = null;
    const cycle = ((performance.now()-began)/15) % 200;
    const p = cycle<=100 ? cycle : 200-cycle;
    const x = aiming, y = Math.max(68, Math.min(401,259-(p-40)*68/15));
    const hit = cups.find(c => c.inPlay && Math.abs(c.x-x)<=24 && Math.abs(c.p-p)<=6);
    attempts++;
    score();
    setPhase("flight");
    setPower(p);
    function land() {
      setBall(320,405);
      setPower(0);
      if (!hit) {
        setPhase("ready");
        status.textContent = p<34 ? "Short! Hold a little longer." :
          p>76 ? "Too much heat. Ease off the power." :
          "Rim or table. Line up the cup and release in its gold zone.";
        return;
      }
      hit.inPlay = false;
      hit.el.classList.add("sunk");
      makes++;
      if (makes===6) {
        const record = best===null || attempts<best;
        if (record) {
          best=attempts;
          try {localStorage.setItem(key,String(best));} catch {}
        }
        score();
        setPhase("won");
        stage.classList.remove("main-event");
        stage.classList.add("cleared");
        call.textContent = "THE RACK IS DOWN";
        status.textContent = "Six cups in "+attempts+" shots. "+(record ? "New personal best!" : "The Thunderdome salutes you.");
      } else {
        score();
        setPhase("ready");
        if (makes===5) {
          cups.find(c=>c.inPlay).el.classList.add("final-cup");
          stage.classList.add("main-event");
          call.textContent = "MAIN EVENT: THE FINAL CUP";
          status.textContent = "Cue the entrance music. One cup left.";
        } else {
          status.textContent = "Splash. "+(6-makes)+" cups left.";
        }
      }
    }
    if (reducedMotion.matches) {land();return;}
    const started = performance.now();
    function fly(now) {
      const t=Math.min(1,(now-started)/550);
      setBall(320+(x-320)*t,405+(y-405)*t-Math.sin(Math.PI*t)*80,1-t*.32);
      if (t<1) frame=requestAnimationFrame(fly);
      else land();
    }
    frame=requestAnimationFrame(fly);
  }
  function aimAt(e) {
    const matrix = table.getScreenCTM();
    if (!matrix) return;
    const pt = new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    setAim(pt.x);
  }
  table.addEventListener("pointerdown",e=>{
    if (!e.isPrimary || e.button!==0 || phase==="flight" || phase==="won") return;
    table.setPointerCapture(e.pointerId);
    aimAt(e);
  });
  table.addEventListener("pointermove",e=>{
    if (e.isPrimary && phase!=="flight" && phase!=="won" && table.hasPointerCapture(e.pointerId)) aimAt(e);
  });
  aimInput.addEventListener("input",()=>setAim(Number(aimInput.value)));
  shoot.addEventListener("pointerdown",e=>{
    if (!e.isPrimary || e.button!==0) return;
    if (start(e.pointerId)) shoot.setPointerCapture(e.pointerId);
  });
  shoot.addEventListener("pointerup",e=>fire(e.pointerId));
  shoot.addEventListener("pointercancel",e=>{if (chargeSource===e.pointerId) cancelCharge();});
  shoot.addEventListener("lostpointercapture",e=>{if (chargeSource===e.pointerId) cancelCharge();});
  shoot.addEventListener("contextmenu",e=>e.preventDefault());
  shoot.addEventListener("blur",()=>{if (chargeSource==="Space" || chargeSource==="Enter") cancelCharge();});
  // Zero-detail clicks also support voice and assistive-technology activation.
  shoot.addEventListener("click",e=>{
    if (e.detail!==0) return;
    if (chargeSource==="toggle") fire("toggle");
    else start("toggle");
  });
  stage.addEventListener("keydown",e=>{
    if (["ArrowLeft","ArrowRight"].includes(e.code) && e.target!==aimInput) {
      e.preventDefault();
      setAim(aiming+(e.code==="ArrowLeft"?-1:1)*(e.shiftKey?3:12));
    }
    if ((e.code==="Space" || e.code==="Enter") && e.target===shoot) {
      e.preventDefault();
      if (!e.repeat) start(e.code);
    }
  });
  stage.addEventListener("keyup",e=>{
    if (e.code===chargeSource) {
      e.preventDefault();
      fire(e.code);
    }
  });
  window.addEventListener("blur",cancelCharge);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelCharge();});
  reset.addEventListener("click",()=>{rack();shoot.focus();});
  rack();
})();
