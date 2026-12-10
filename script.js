(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFinePointer = window.matchMedia('(pointer: fine)').matches;

  /* ==================== GLOBAL POINTER STATE ==================== */
  const pointer = {
    x: window.innerWidth * 0.6,
    y: window.innerHeight * 0.4,
    prevX: window.innerWidth * 0.6,
    prevY: window.innerHeight * 0.4,
    speed: 0,
    active: false,
  };

  /* ==================== CUSTOM CURSOR & HUD COORDS ==================== */
  const cursorGlow = document.getElementById('cursor-glow');
  const cursorRing = document.getElementById('cursor-ring');
  const cursorDot = document.getElementById('cursor-dot');
  const hudXY = document.getElementById('hud-xy');

  let ringX = pointer.x;
  let ringY = pointer.y;

  if (isFinePointer && !prefersReducedMotion) {
    document.body.classList.add('custom-cursor-active');
  }

  window.addEventListener('mousemove', (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;

    if (hudXY) {
      const px = String(Math.round(pointer.x)).padStart(4, '0');
      const py = String(Math.round(pointer.y)).padStart(4, '0');
      hudXY.textContent = `${px},${py}`;
    }

    if (cursorDot && isFinePointer && !prefersReducedMotion) {
      cursorDot.style.left = `${pointer.x}px`;
      cursorDot.style.top = `${pointer.y}px`;
    }
    if (cursorGlow && isFinePointer && !prefersReducedMotion) {
      cursorGlow.style.left = `${pointer.x}px`;
      cursorGlow.style.top = `${pointer.y}px`;
    }
  }, { passive: true });

  window.addEventListener('mousedown', () => {
    cursorRing?.classList.add('clicking');
  });

  window.addEventListener('mouseup', () => {
    cursorRing?.classList.remove('clicking');
  });

  document.querySelectorAll('a, button, .interactive-card, .filter-chip').forEach((el) => {
    el.addEventListener('mouseenter', () => cursorRing?.classList.add('hovering'));
    el.addEventListener('mouseleave', () => cursorRing?.classList.remove('hovering'));
  });

  /* ==================== 3D CURSOR CARD TILT & SPOTLIGHT ==================== */
  const cards = document.querySelectorAll('.interactive-card');
  cards.forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mx', `${x}px`);
      card.style.setProperty('--my', `${y}px`);

      if (!prefersReducedMotion && isFinePointer) {
        const rx = ((y / rect.height) - 0.5) * -4.2;
        const ry = ((x / rect.width) - 0.5) * 4.2;
        card.style.transform = `perspective(950px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      }
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });

  /* ==================== MAGNETIC ELEMENTS ==================== */
  if (isFinePointer && !prefersReducedMotion) {
    document.querySelectorAll('[data-magnetic]').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const rect = el.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }

  /* ==================== INTERACTIVE PCB / NODE CANVAS ==================== */
  const canvas = document.getElementById('tech-canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let nodes = [];
  const pulses = [];

  function initCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.max(36, Math.min(88, Math.floor((width * height) / 17500)));
    nodes = Array.from({ length: targetCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      r: Math.random() * 1.6 + 1.2,
      energy: 0,
    }));
  }

  window.addEventListener('resize', initCanvas);
  window.addEventListener('click', (e) => {
    if (prefersReducedMotion) return;
    pulses.push({ x: e.clientX, y: e.clientY, r: 6, alpha: 0.7 });
  });

  initCanvas();

  /* ==================== HERO KINEMATICS RADAR ==================== */
  const radarStage = document.getElementById('radar-stage');
  const radarSweep = document.getElementById('radar-sweep');
  const armLink = document.getElementById('arm-link');
  const armJoint = document.getElementById('arm-joint');
  const armHalo = document.getElementById('arm-halo');
  const telemetryAngle = document.getElementById('telemetry-angle');
  const telemetryVel = document.getElementById('telemetry-vel');
  const telemetryVec = document.getElementById('telemetry-vec');

  let sweepAngle = 0;
  let smoothArmAngle = -Math.PI / 4;
  let smoothArmDist = 96;

  function updateRadar() {
    if (!radarStage) return;
    const rect = radarStage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const dx = pointer.x - cx;
    const dy = pointer.y - cy;
    const targetAngle = Math.atan2(dy, dx);
    const rawDist = Math.hypot(dx, dy);
    const targetDist = Math.min(118, Math.max(44, rawDist * 0.32));

    let diff = targetAngle - smoothArmAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    smoothArmAngle += diff * 0.14;
    smoothArmDist += (targetDist - smoothArmDist) * 0.14;

    const jx = 160 + Math.cos(smoothArmAngle) * smoothArmDist;
    const jy = 160 + Math.sin(smoothArmAngle) * smoothArmDist;

    armLink?.setAttribute('x2', jx.toFixed(1));
    armLink?.setAttribute('y2', jy.toFixed(1));
    armJoint?.setAttribute('cx', jx.toFixed(1));
    armJoint?.setAttribute('cy', jy.toFixed(1));
    armHalo?.setAttribute('cx', jx.toFixed(1));
    armHalo?.setAttribute('cy', jy.toFixed(1));

    if (!prefersReducedMotion) {
      sweepAngle = (sweepAngle + 1.1) % 360;
      radarSweep?.setAttribute('transform', `rotate(${sweepAngle.toFixed(1)} 160 160)`);
    }

    const deg = ((smoothArmAngle * 180) / Math.PI + 360) % 360;
    if (telemetryAngle) telemetryAngle.textContent = `${deg.toFixed(1).padStart(5, '0')}°`;
    if (telemetryVel) telemetryVel.textContent = `${pointer.speed.toFixed(1).padStart(4, '0')} px/f`;
    if (telemetryVec) {
      const nx = Math.cos(smoothArmAngle).toFixed(2);
      const ny = Math.sin(smoothArmAngle).toFixed(2);
      telemetryVec.textContent = `${Number(nx) >= 0 ? '+' : ''}${nx}, ${Number(ny) >= 0 ? '+' : ''}${ny}`;
    }
  }

  /* ==================== ANIMATION LOOP ==================== */
  function tick() {
    const instSpeed = Math.hypot(pointer.x - pointer.prevX, pointer.y - pointer.prevY);
    pointer.speed = pointer.speed * 0.82 + instSpeed * 0.18;
    pointer.prevX = pointer.x;
    pointer.prevY = pointer.y;

    if (cursorRing && isFinePointer && !prefersReducedMotion) {
      ringX += (pointer.x - ringX) * 0.2;
      ringY += (pointer.y - ringY) * 0.2;
      cursorRing.style.left = `${ringX}px`;
      cursorRing.style.top = `${ringY}px`;
    }

    updateRadar();

    if (ctx && canvas) {
      ctx.clearRect(0, 0, width, height);

      for (let i = pulses.length - 1; i >= 0; i -= 1) {
        const p = pulses[i];
        p.r += 5.5;
        p.alpha *= 0.94;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 255, 136, ${p.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        if (p.alpha < 0.03) pulses.splice(i, 1);
      }

      const mouseRadius = 180;
      const linkRadius = 135;

      for (let i = 0; i < nodes.length; i += 1) {
        const n = nodes[i];

        if (!prefersReducedMotion) {
          n.x += n.vx;
          n.y += n.vy;

          if (n.x < 0 || n.x > width) n.vx *= -1;
          if (n.y < 0 || n.y > height) n.vy *= -1;

          if (pointer.active) {
            const dx = pointer.x - n.x;
            const dy = pointer.y - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist < mouseRadius && dist > 1) {
              const force = (1 - dist / mouseRadius) * 0.025;
              n.vx += (dx / dist) * force;
              n.vy += (dy / dist) * force;
              n.energy = Math.min(1, n.energy + 0.08);
            } else {
              n.energy *= 0.94;
            }
          }

          n.vx = Math.max(-1.1, Math.min(1.1, n.vx * 0.992));
          n.vy = Math.max(-1.1, Math.min(1.1, n.vy * 0.992));
        }

        for (let j = i + 1; j < nodes.length; j += 1) {
          const m = nodes[j];
          const dx = n.x - m.x;
          const dy = n.y - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist < linkRadius) {
            const baseAlpha = (1 - dist / linkRadius) * 0.16;
            const boost = Math.max(n.energy, m.energy) * 0.25;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = `rgba(0, 255, 136, ${(baseAlpha + boost).toFixed(3)})`;
            ctx.lineWidth = 0.8 + boost * 1.4;
            ctx.stroke();
          }
        }

        if (pointer.active) {
          const md = Math.hypot(pointer.x - n.x, pointer.y - n.y);
          if (md < mouseRadius) {
            const alpha = (1 - md / mouseRadius) * 0.42;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(pointer.x, pointer.y);
            ctx.strokeStyle = `rgba(52, 255, 161, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r + n.energy * 1.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 255, 136, ${(0.28 + n.energy * 0.65).toFixed(3)})`;
        ctx.fill();
      }
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);

  /* ==================== SKILL & PROJECT FILTERS ==================== */
  const skillButtons = document.querySelectorAll('[data-skill-filter]');
  const skillGroups = document.querySelectorAll('.skill-group');

  skillButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.skillFilter;
      skillButtons.forEach((b) => b.classList.toggle('active', b === btn));
      skillGroups.forEach((group) => {
        if (cat === 'all') {
          group.classList.remove('dimmed', 'highlighted');
        } else {
          const match = group.dataset.skillCat === cat;
          group.classList.toggle('dimmed', !match);
          group.classList.toggle('highlighted', match);
        }
      });
    });
  });

  const projectButtons = document.querySelectorAll('[data-project-filter]');
  const projectCards = document.querySelectorAll('.project-card');

  projectButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.projectFilter;
      projectButtons.forEach((b) => b.classList.toggle('active', b === btn));
      projectCards.forEach((card) => {
        const match = cat === 'all' || card.dataset.projectCat === cat;
        card.classList.toggle('hidden', !match);
        if (match) card.classList.add('visible');
      });
    });
  });

  /* ==================== PROJECT SIGNAL FLOW MODAL ==================== */
  const PROJECT_PIPELINES = {
    'notice-board': {
      domain: 'IOT & WEB SYSTEMS',
      title: 'Smart IoT Notice Board',
      desc: 'Developed a Raspberry Pi-based IoT notice board featuring a web-based admin panel, real-time content synchronization, and automated display of notices, timetables, achievements, weather, and live news.',
      flow: ['Web Admin Panel (HTML/CSS/JS)', 'REST API (Flask)', 'Python Sync Engine', 'Raspberry Pi Display'],
      stack: ['Raspberry Pi', 'Python', 'Flask', 'REST API', 'HTML', 'CSS', 'JavaScript'],
    },
    'gesture-robot': {
      domain: 'ROBOTICS & IMU CONTROL',
      title: 'Gesture-Controlled Robot',
      desc: 'Built a gesture-controlled mobile robot using an ESP32, MPU6050 IMU, and L298N motor driver; implemented motion control using accelerometer and gyroscope data.',
      flow: ['MPU6050 IMU (Accel + Gyro)', 'ESP32 Microcontroller', 'L298N Motor Driver', 'Mobile Robot Motion'],
      stack: ['ESP32', 'MPU6050', 'L298N'],
    },
    irrigation: {
      domain: 'AUTOMATED SENSING',
      title: 'Automated Irrigation System',
      desc: 'Designed and simulated an Arduino-based irrigation system with soil moisture sensing, automatic watering, and visual status indication.',
      flow: ['Soil Moisture Sensor', 'Arduino Controller', 'Automatic Watering Output', 'Visual Status Indicator'],
      stack: ['Arduino', 'Soil Moisture Sensor', 'Tinkercad'],
    },
    'hand-dryer': {
      domain: 'SENSOR-DRIVEN HARDWARE',
      title: 'Motion-Activated Hand Dryer',
      desc: 'Developed and implemented a PIR-based automatic hand dryer using a transistor switching circuit for sensor-driven operation.',
      flow: ['PIR Motion Sensor', 'Signal Trigger', 'Transistor Switching Circuit', 'Hand Dryer Activation'],
      stack: ['PIR Sensor', 'Transistor Switching'],
    },
  };

  const projectModal = document.getElementById('project-modal');
  const modalDomain = document.getElementById('modal-domain');
  const modalTitle = document.getElementById('modal-title');
  const modalDesc = document.getElementById('modal-desc');
  const modalFlow = document.getElementById('modal-flow');
  const modalStack = document.getElementById('modal-stack');
  const modalClose = document.getElementById('modal-close');

  function openProjectModal(id) {
    const data = PROJECT_PIPELINES[id];
    if (!data || !projectModal) return;
    modalDomain.textContent = data.domain;
    modalTitle.textContent = data.title;
    modalDesc.textContent = data.desc;

    modalFlow.innerHTML = '';
    data.flow.forEach((step, idx) => {
      const node = document.createElement('span');
      node.className = 'flow-node';
      node.textContent = step;
      modalFlow.appendChild(node);
      if (idx < data.flow.length - 1) {
        const arrow = document.createElement('span');
        arrow.className = 'flow-arrow';
        arrow.textContent = '→';
        modalFlow.appendChild(arrow);
      }
    });

    modalStack.innerHTML = '';
    data.stack.forEach((item) => {
      const tag = document.createElement('span');
      tag.textContent = item;
      modalStack.appendChild(tag);
    });

    projectModal.hidden = false;
    projectModal.setAttribute('aria-hidden', 'false');
  }

  function closeProjectModal() {
    if (!projectModal) return;
    projectModal.hidden = true;
    projectModal.setAttribute('aria-hidden', 'true');
  }

  document.querySelectorAll('[data-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => openProjectModal(btn.dataset.inspect));
  });

  modalClose?.addEventListener('click', closeProjectModal);
  projectModal?.addEventListener('click', (e) => {
    if (e.target === projectModal) closeProjectModal();
  });

  /* ==================== COPY TO CLIPBOARD & TOAST ==================== */
  const toast = document.getElementById('toast');
  let toastTimer = null;

  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2300);
  }

  async function copyValue(value) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`Copied: ${value}`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(ok ? `Copied: ${value}` : `Value: ${value}`);
    }
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => copyValue(btn.dataset.copy));
  });

  /* ==================== COMMAND PALETTE ==================== */
  const cmdModal = document.getElementById('cmd-modal');
  const cmdTrigger = document.getElementById('cmd-trigger');
  const cmdInput = document.getElementById('cmd-input');
  const cmdList = document.getElementById('cmd-list');

  const COMMANDS = [
    { label: 'Go to Overview & Summary', hint: '#top', action: () => { window.location.hash = '#top'; } },
    { label: 'Go to Education & Technical Skills', hint: '#education-skills', action: () => { window.location.hash = '#education-skills'; } },
    { label: 'Go to Industrial Experience', hint: '#experience', action: () => { window.location.hash = '#experience'; } },
    { label: 'Go to Projects', hint: '#projects', action: () => { window.location.hash = '#projects'; } },
    { label: 'Go to Training, Leadership & Hackathons', hint: '#credentials', action: () => { window.location.hash = '#credentials'; } },
    { label: 'Go to Contact Uplink', hint: '#contact', action: () => { window.location.hash = '#contact'; } },
    { label: 'Copy Email (jobisbijoy123@gmail.com)', hint: 'CLIPBOARD', action: () => copyValue('jobisbijoy123@gmail.com') },
    { label: 'Copy Phone (+91 8304807560)', hint: 'CLIPBOARD', action: () => copyValue('+91 8304807560') },
    { label: 'Open GitHub Profile', hint: 'EXTERNAL', action: () => window.open('https://github.com/me-jobis', '_blank', 'noopener,noreferrer') },
    { label: 'Open LinkedIn Profile', hint: 'EXTERNAL', action: () => window.open('https://linkedin.com/in/jobis-bijo', '_blank', 'noopener,noreferrer') },
  ];

  let filteredCommands = [...COMMANDS];
  let selectedCmdIdx = 0;

  function updateCmdSelection() {
    if (!cmdList) return;
    cmdList.querySelectorAll('.cmd-item').forEach((btn, idx) => {
      btn.classList.toggle('selected', idx === selectedCmdIdx);
    });
  }

  function renderCommands(query = '') {
    if (!cmdList) return;
    const q = query.trim().toLowerCase();
    filteredCommands = COMMANDS.filter((c) => c.label.toLowerCase().includes(q) || c.hint.toLowerCase().includes(q));
    selectedCmdIdx = 0;
    cmdList.innerHTML = '';

    filteredCommands.forEach((cmd, idx) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cmd-item${idx === 0 ? ' selected' : ''}`;
      btn.innerHTML = `<span>${cmd.label}</span><small>${cmd.hint}</small>`;
      btn.addEventListener('click', () => {
        closeCmdModal();
        cmd.action();
      });
      li.appendChild(btn);
      cmdList.appendChild(li);
    });
  }

  function openCmdModal() {
    if (!cmdModal) return;
    cmdModal.hidden = false;
    cmdModal.setAttribute('aria-hidden', 'false');
    if (cmdInput) {
      cmdInput.value = '';
      renderCommands('');
      cmdInput.focus();
    }
  }

  function closeCmdModal() {
    if (!cmdModal) return;
    cmdModal.hidden = true;
    cmdModal.setAttribute('aria-hidden', 'true');
  }

  cmdTrigger?.addEventListener('click', openCmdModal);
  cmdInput?.addEventListener('input', (e) => renderCommands(e.target.value));
  cmdInput?.addEventListener('keydown', (e) => {
    if (!filteredCommands.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      selectedCmdIdx = (selectedCmdIdx + 1) % filteredCommands.length;
      updateCmdSelection();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      selectedCmdIdx = (selectedCmdIdx - 1 + filteredCommands.length) % filteredCommands.length;
      updateCmdSelection();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filteredCommands[selectedCmdIdx];
      if (chosen) {
        closeCmdModal();
        chosen.action();
      }
    }
  });
  cmdModal?.addEventListener('click', (e) => {
    if (e.target === cmdModal) closeCmdModal();
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (cmdModal && !cmdModal.hidden) closeCmdModal();
      else openCmdModal();
    } else if (e.key === 'Escape') {
      closeProjectModal();
      closeCmdModal();
    }
  });

  /* ==================== MOBILE MENU & SCROLL REVEAL ==================== */
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const mobileNav = document.getElementById('mobile-nav');

  mobileBtn?.addEventListener('click', () => {
    const isOpen = mobileNav?.classList.toggle('open');
    mobileBtn.setAttribute('aria-expanded', String(Boolean(isOpen)));
    mobileNav?.setAttribute('aria-hidden', String(!isOpen));
  });

  document.querySelectorAll('.mobile-nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      mobileNav?.classList.remove('open');
      mobileBtn?.setAttribute('aria-expanded', 'false');
      mobileNav?.setAttribute('aria-hidden', 'true');
    });
  });

  const revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !prefersReducedMotion) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('visible'));
  }

  const navLinks = document.querySelectorAll('.main-nav .nav-link');
  const sections = document.querySelectorAll('main section[id]');
  if ('IntersectionObserver' in window) {
    const navSpy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.getAttribute('id');
          navLinks.forEach((link) => {
            link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
          });
        }
      });
    }, { rootMargin: '-40% 0px -50% 0px' });
    sections.forEach((sec) => navSpy.observe(sec));
  }

  const yearNow = document.getElementById('year-now');
  if (yearNow) yearNow.textContent = String(new Date().getFullYear());
})();
