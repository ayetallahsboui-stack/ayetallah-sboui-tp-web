(function () {
      /* 1. MODE SOMBRE / CLAIR MÉMORISÉ */
      const root = document.documentElement;
      const themeToggle = document.getElementById('theme-toggle');
      const savedTheme = localStorage.getItem('ayatallah-theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        root.setAttribute('data-theme', savedTheme);
      }

      function syncThemeIcon() {
        const isDark = root.getAttribute('data-theme') === 'dark';
        themeToggle.textContent = isDark ? '☀️' : '🌙';
      }
      syncThemeIcon();

      themeToggle.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        localStorage.setItem('ayatallah-theme', next);
        syncThemeIcon();
      });

      /* 2. MENU MOBILE & LIEN ACTIF AU DÉFILEMENT */
      const menuToggle = document.getElementById('menu-toggle');
      const navLinks = document.getElementById('nav-links');
      const navAnchors = Array.from(navLinks.querySelectorAll('a'));

      menuToggle.addEventListener('click', () => {
        const isOpen = navLinks.classList.toggle('open');
        menuToggle.setAttribute('aria-expanded', String(isOpen));
      });

      navAnchors.forEach((link) => {
        link.addEventListener('click', () => {
          navLinks.classList.remove('open');
          menuToggle.setAttribute('aria-expanded', 'false');
        });
      });

      const sections = Array.from(document.querySelectorAll('main section[id]'));
      function updateActiveNav() {
        const scrollPos = window.scrollY + 140;
        let currentId = sections[0]?.id || 'accueil';
        sections.forEach((sec) => {
          if (scrollPos >= sec.offsetTop) {
            currentId = sec.id;
          }
        });
        navAnchors.forEach((a) => {
          a.classList.toggle('active', a.getAttribute('href') === '#' + currentId);
        });
      }

      /* 3. BOUTON RETOUR EN HAUT */
      const backToTop = document.getElementById('back-to-top');
      window.addEventListener('scroll', () => {
        updateActiveNav();
        backToTop.classList.toggle('visible', window.scrollY > 360);
      });

      backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });

      /* 4. REPLI AUTOMATIQUE SUR LE MONOGRAMME SI PHOTO ABSENTE */
      const profileImg = document.getElementById('profile-img');
      const photoFrame = document.getElementById('photo-frame');
      profileImg.addEventListener('error', () => {
        photoFrame.classList.add('no-photo');
      });

      /* 5. SÉLECTEUR DE PROFIL DYNAMIQUE DANS L'EN-TÊTE */
      const profiles = {
        all: {
          kicker: 'Coaching Sportif · Business Intelligence · Contenu Digital',
          subtitle: 'Coach Sportif / Fitness Trainer · Athlète de Kick-boxing · Étudiante en Business Intelligence (ESEN)',
          bio: 'Coach sportif passionnée, dynamique et à l’écoute, spécialisée en musculation, fitness, Pilates, aquafit, nutrition et cours collectifs féminins. En parallèle, étudiante en 2e année de Licence Business Computing (parcours Business Intelligence à l’ESEN), j’allie expertise terrain, rigueur analytique (UML, SQL/Oracle, développement web) et planification éditoriale pour accompagner aussi bien les objectifs sportifs que les projets numériques.'
        },
        sport: {
          kicker: 'Bien-être · Fitness · Coaching Individuel & Collectif',
          subtitle: 'Coach Sportif / Fitness Trainer · Athlète de Kick-boxing (Ceinture marron)',
          bio: 'Coach sportif diplômée (AS Coaching), spécialisée en musculation, fitness, Pilates, aquafit, nutrition et cours collectifs féminins. Athlète de kick-boxing et créatrice de publications planifiées selon un calendrier éditorial pour les salles de sport, j’allie expertise terrain, motivation et maîtrise des outils numériques pour accompagner chaque objectif.'
        },
        it: {
          kicker: 'ESEN La Manouba · Data, Modélisation & Web',
          subtitle: 'Business Analyst Junior (BI) · Étudiante en Business Computing (2025 – 2028)',
          bio: 'Étudiante en 2e année de Licence Business Computing — parcours Business Intelligence à l’ESEN (diplôme prévu en 2028), je combine gestion/économie et informatique décisionnelle (UML, SQL/Oracle, Excel avancé, développement web). Titulaire du statut d’étudiant entrepreneur (projet Haqqi), je suis disponible pour un stage ou un poste junior.'
        }
      };

      const switchBtns = document.querySelectorAll('.switch-btn');
      const kickerEl = document.getElementById('hero-kicker');
      const subtitleEl = document.getElementById('hero-subtitle');
      const bioEl = document.getElementById('hero-bio');

      switchBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.profile;
          if (!profiles[key]) return;
          switchBtns.forEach((b) => {
            b.classList.toggle('active', b === btn);
            b.setAttribute('aria-selected', String(b === btn));
          });
          kickerEl.textContent = profiles[key].kicker;
          subtitleEl.textContent = profiles[key].subtitle;
          bioEl.textContent = profiles[key].bio;
        });
      });

      /* 6. FILTRES INTERACTIFS (EXPÉRIENCES & PROJETS) */
      function bindFilter(groupName, gridId) {
        const bar = document.querySelector(`[data-filter-group="${groupName}"]`);
        const grid = document.getElementById(gridId);
        if (!bar || !grid) return;
        const buttons = bar.querySelectorAll('.filter-btn');
        const cards = grid.querySelectorAll('[data-category]');

        buttons.forEach((btn) => {
          btn.addEventListener('click', () => {
            const filter = btn.dataset.filter;
            buttons.forEach((b) => b.classList.toggle('active', b === btn));
            cards.forEach((card) => {
              const cats = card.dataset.category.split(' ');
              const show = filter === 'all' || cats.includes(filter);
              card.classList.toggle('is-hidden', !show);
            });
          });
        });
      }

      bindFilter('exp', 'exp-grid');
      bindFilter('proj', 'proj-grid');

      /* 7. ANIMATION DES BARRES DE COMPÉTENCES AU DÉFILEMENT */
      const skillBars = document.querySelectorAll('.skill-fill');
      const animateSkills = () => {
        skillBars.forEach((bar) => {
          bar.style.width = bar.dataset.level + '%';
        });
      };

      if ('IntersectionObserver' in window) {
        const skillsSec = document.getElementById('competences');
        const observer = new IntersectionObserver(
          (entries, obs) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                animateSkills();
                obs.disconnect();
              }
            });
          },
          { threshold: 0.2 }
        );
        observer.observe(skillsSec);
      } else {
        animateSkills();
      }

      /* 8. VALIDATION DU FORMULAIRE DE CONTACT CÔTÉ CLIENT */
      const form = document.getElementById('contact-form');
      const statusEl = document.getElementById('form-status');
      const fields = {
        nom: {
          el: document.getElementById('nom'),
          err: document.getElementById('err-nom'),
          validate: (v) => v.trim().length >= 2 ? '' : 'Veuillez saisir votre nom complet (au moins 2 caractères).'
        },
        email: {
          el: document.getElementById('email'),
          err: document.getElementById('err-email'),
          validate: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? '' : 'Veuillez saisir une adresse email valide.'
        },
        objet: {
          el: document.getElementById('objet'),
          err: document.getElementById('err-objet'),
          validate: (v) => v.trim().length >= 3 ? '' : 'Veuillez préciser un objet (au moins 3 caractères).'
        },
        message: {
          el: document.getElementById('message'),
          err: document.getElementById('err-message'),
          validate: (v) => v.trim().length >= 10 ? '' : 'Votre message doit contenir au moins 10 caractères.'
        }
      };

      Object.values(fields).forEach((f) => {
        f.el.addEventListener('input', () => {
          const msg = f.validate(f.el.value);
          f.err.textContent = msg;
          f.el.classList.toggle('invalid', Boolean(msg));
        });
      });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        let valid = true;
        Object.values(fields).forEach((f) => {
          const msg = f.validate(f.el.value);
          f.err.textContent = msg;
          f.el.classList.toggle('invalid', Boolean(msg));
          if (msg) valid = false;
        });

        statusEl.className = 'form-status';
        if (!valid) {
          statusEl.textContent = 'Merci de corriger les champs signalés avant l’envoi.';
          statusEl.classList.add('error');
          return;
        }

        const nomVal = fields.nom.el.value.trim();
        statusEl.textContent = `Merci ${nomVal} ! Votre message a bien été validé. Vous pouvez également m'écrire directement à ayetallah.sboui@esen.tn.`;
        statusEl.classList.add('success');
        form.reset();
      });
    })();
