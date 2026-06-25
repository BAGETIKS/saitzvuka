/* =========================================================
   WIX SOUND — общий интерактив и моушн (все страницы).
   Чистый JS без зависимостей. Каждый блок самостоятелен:
   если элемента нет на странице — код просто пропускается.
   ========================================================= */

(function () {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* -------------------------------------------------------
     1. Прелоадер
     ------------------------------------------------------- */
  window.addEventListener('load', function () {
    const p = document.getElementById('preloader');
    if (p) setTimeout(() => p.classList.add('is-hidden'), 500);
  });

  /* -------------------------------------------------------
     2. Шапка при прокрутке + прогресс-бар
     ------------------------------------------------------- */
  const header = document.getElementById('header');
  const progress = document.getElementById('scrollProgress');
  function onScroll() {
    const y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 40);
    if (progress) {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (h > 0 ? (y / h) * 100 : 0) + '%';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* -------------------------------------------------------
     3. Мобильное меню (бургер)
     ------------------------------------------------------- */
  const burger = document.getElementById('burger');
  const mobileMenu = document.getElementById('mobileMenu');
  if (burger && mobileMenu) {
    function toggleMenu(open) {
      const isOpen = open !== undefined ? open : !burger.classList.contains('is-open');
      burger.classList.toggle('is-open', isOpen);
      mobileMenu.classList.toggle('is-open', isOpen);
      burger.setAttribute('aria-expanded', String(isOpen));
      mobileMenu.setAttribute('aria-hidden', String(!isOpen));
      document.body.style.overflow = isOpen ? 'hidden' : '';
    }
    burger.addEventListener('click', () => toggleMenu());
    mobileMenu.querySelectorAll('a').forEach(l => l.addEventListener('click', () => toggleMenu(false)));
  }

  /* -------------------------------------------------------
     4. Reveal-анимации (IntersectionObserver)
     ------------------------------------------------------- */
  const revealEls = document.querySelectorAll('[data-reveal]');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.style.setProperty('--reveal-delay', entry.target.getAttribute('data-delay') || 0);
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('is-visible'));
  }

  /* -------------------------------------------------------
     5. Счётчики статистики
     ------------------------------------------------------- */
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length && 'IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseInt(el.getAttribute('data-count'), 10);
        if (reduceMotion) { el.textContent = target.toLocaleString('ru-RU'); obs.unobserve(el); return; }
        const dur = 1600, start = performance.now();
        function tick(now) {
          const p = Math.min((now - start) / dur, 1);
          const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
          el.textContent = Math.round(target * eased).toLocaleString('ru-RU');
          if (p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
        obs.unobserve(el);
      });
    }, { threshold: 0.5 });
    counters.forEach(c => cio.observe(c));
  }

  /* -------------------------------------------------------
     6. Кастомный курсор + hover-увеличение
     ------------------------------------------------------- */
  if (!isTouch) {
    const cursor = document.getElementById('cursor');
    const dot = document.getElementById('cursorDot');
    if (cursor && dot) {
      let mx = 0, my = 0, rx = 0, ry = 0;
      window.addEventListener('mousemove', e => {
        mx = e.clientX; my = e.clientY;
        dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
      });
      (function render() {
        rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
        cursor.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
        requestAnimationFrame(render);
      })();
      document.querySelectorAll('a, button, [data-cursor="hover"]').forEach(el => {
        el.addEventListener('mouseenter', () => cursor.classList.add('is-hover'));
        el.addEventListener('mouseleave', () => cursor.classList.remove('is-hover'));
      });
    }
  }

  /* -------------------------------------------------------
     7a. Параллакс элементов с data-depth (кластер фото и т.п.):
         реагируют на движение мыши и лёгкий сдвиг от скролла.
     ------------------------------------------------------- */
  const depthEls = document.querySelectorAll('[data-depth]');
  if (depthEls.length && !reduceMotion) {
    let mxN = 0, myN = 0;
    if (!isTouch) {
      window.addEventListener('mousemove', e => {
        mxN = (e.clientX / window.innerWidth - 0.5) * 2;
        myN = (e.clientY / window.innerHeight - 0.5) * 2;
      });
    }
    (function moveDepth() {
      const sy = window.scrollY;
      depthEls.forEach(el => {
        const d = parseFloat(el.dataset.depth) || 0;
        const tx = mxN * d * 16;
        const ty = myN * d * 16 + sy * d * 0.05;
        el.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      });
      requestAnimationFrame(moveDepth);
    })();
  }

  /* -------------------------------------------------------
     7b. Секция микрофона: плавная анимация при скролле
         (вращение + масштаб + параллакс по мере прохождения).
     ------------------------------------------------------- */
  const micSection = document.getElementById('micShow');
  const micImg = micSection ? micSection.querySelector('.mic__img') : null;
  if (micSection && micImg && !reduceMotion) {
    function updateMic() {
      const rect = micSection.getBoundingClientRect();
      const vh = window.innerHeight;
      if (rect.bottom < 0 || rect.top > vh) return;
      // p: 0 когда секция входит снизу, 1 когда уходит сверху
      const p = clamp((vh - rect.top) / (vh + rect.height), 0, 1);
      const rot = (p - 0.5) * 26;          // -13deg … +13deg
      const scale = 0.92 + p * 0.16;        // 0.92 … 1.08
      const ty = (0.5 - p) * 40;            // лёгкий вертикальный параллакс
      micImg.style.transform = `translateY(${ty}px) rotate(${rot}deg) scale(${scale})`;
    }
    window.addEventListener('scroll', updateMic, { passive: true });
    window.addEventListener('resize', updateMic);
    updateMic();
  }

  /* -------------------------------------------------------
     7c. Неоновая «рельса»: рисуется по мере прокрутки страницы
         (страница «Студия»). Голубой неон, голова яркая, хвост тускнеет.
     ------------------------------------------------------- */
  const neonPath = document.getElementById('neonPath');
  if (neonPath && !reduceMotion) {
    const len = neonPath.getTotalLength();
    neonPath.style.strokeDasharray = len;
    neonPath.style.strokeDashoffset = len;          // изначально не нарисован
    function drawNeon() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
      // «рисуется» по ходу скролла
      neonPath.style.strokeDashoffset = String(len * (1 - p));
    }
    window.addEventListener('scroll', drawNeon, { passive: true });
    window.addEventListener('resize', drawNeon);
    drawNeon();
  }

  /* -------------------------------------------------------
     8. Галерея: авто-карусель + ручная прокрутка/drag
     ------------------------------------------------------- */
  const galleryViewport = document.getElementById('galleryViewport');
  const galleryTrack = document.getElementById('galleryTrack');
  if (galleryViewport && galleryTrack) {
    galleryTrack.innerHTML += galleryTrack.innerHTML; // дублируем для бесшовного цикла
    let half = 0;
    const measure = () => { half = galleryTrack.scrollWidth / 2; };
    measure();
    window.addEventListener('load', measure);
    window.addEventListener('resize', measure);

    const speed = 0.5;
    let paused = reduceMotion, dragging = false, startX = 0, startScroll = 0, resumeTimer;

    (function loop() {
      if (!paused && half > 0) galleryViewport.scrollLeft += speed;
      requestAnimationFrame(loop);
    })();

    galleryViewport.addEventListener('scroll', () => {
      if (half <= 0) return;
      if (galleryViewport.scrollLeft >= half) galleryViewport.scrollLeft -= half;
      else if (galleryViewport.scrollLeft <= 0) galleryViewport.scrollLeft += half;
    }, { passive: true });

    galleryViewport.addEventListener('mouseenter', () => { if (!reduceMotion) paused = true; });
    galleryViewport.addEventListener('mouseleave', () => { if (!dragging && !reduceMotion) paused = false; });

    const scheduleResume = () => {
      clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => { if (!dragging && !reduceMotion) paused = false; }, 1400);
    };

    galleryViewport.addEventListener('pointerdown', e => {
      paused = true;
      if (e.pointerType === 'mouse') {
        dragging = true; startX = e.clientX; startScroll = galleryViewport.scrollLeft;
        galleryViewport.classList.add('is-dragging');
        galleryViewport.setPointerCapture(e.pointerId);
      }
    });
    galleryViewport.addEventListener('pointermove', e => {
      if (dragging) galleryViewport.scrollLeft = startScroll - (e.clientX - startX);
    });
    const endDrag = () => { dragging = false; galleryViewport.classList.remove('is-dragging'); scheduleResume(); };
    galleryViewport.addEventListener('pointerup', endDrag);
    galleryViewport.addEventListener('pointercancel', endDrag);
    galleryViewport.addEventListener('wheel', () => { paused = true; scheduleResume(); }, { passive: true });
    galleryViewport.addEventListener('touchstart', () => { paused = true; }, { passive: true });
    galleryViewport.addEventListener('touchend', scheduleResume, { passive: true });
  }

  /* -------------------------------------------------------
     9. Плавный скролл по якорям одной страницы
     ------------------------------------------------------- */
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', function (e) {
      const id = this.getAttribute('href');
      if (id === '#' || id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - (header ? header.offsetHeight : 0) + 1;
      window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  });

  /* -------------------------------------------------------
     10. Валидация формы брони
     ------------------------------------------------------- */
  const form = document.getElementById('bookingForm');
  if (form) {
    const success = document.getElementById('bookingSuccess');
    function setError(field, msg) {
      field.closest('.field').classList.toggle('is-invalid', !!msg);
      const err = form.querySelector(`[data-error-for="${field.id}"]`);
      if (err) err.textContent = msg || '';
    }
    function validate(field) {
      const v = field.value.trim();
      if (field.hasAttribute('required') && !v) { setError(field, 'Заполни это поле'); return false; }
      if (field.type === 'tel' && v && v.replace(/\D/g, '').length < 10) { setError(field, 'Проверь номер телефона'); return false; }
      setError(field, ''); return true;
    }
    form.querySelectorAll('input, select, textarea').forEach(f => {
      f.addEventListener('blur', () => validate(f));
      f.addEventListener('input', () => { if (f.closest('.field').classList.contains('is-invalid')) validate(f); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      let ok = true;
      form.querySelectorAll('[required]').forEach(f => { if (!validate(f)) ok = false; });
      if (!ok) return;
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = 'Отправляем…';
      // Здесь была бы реальная отправка (fetch). Сейчас — имитация.
      setTimeout(() => {
        form.querySelectorAll('.field').forEach(f => f.style.display = 'none');
        btn.style.display = 'none';
        if (success) success.hidden = false;
      }, 800);
    });
  }

})();
