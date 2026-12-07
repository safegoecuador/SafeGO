  /* ---------------- Ciclo de vida ---------------- */
  function onResume() {
    if (!S) return;
    try {
      if (ACTIVE_STATE_UID) Trip.restore();
      if (currentTab === 'trip' && !stack.length && S.trip) updateTripPanel();
      else if (!sheetOpen) render();
    } catch (e) { console.error('onResume', e); }
  }

  function showFatal(e) {
    console.error(e);
    var view = document.getElementById('view');
    if (view) {
      view.innerHTML = '<div class="card warn"><h3>No se pudo iniciar</h3><p>' +
        esc(String((e && e.message) || e)) + '</p></div>';
    }
  }

  function handleAuth(user, profile) {
    if (!user) {
      if (ACTIVE_STATE_UID && S && S.trip) {
        try { Trip.cancel(); } catch (e) { console.error('Trip.cancel', e); }
      }
      ACTIVE_STATE_UID = null;
      S = defaultState();
      AccountUi.screen = 'welcome';
      AccountUi.role = '';
      AccountUi.invites = [];
      AccountUi.values = {};
      AccountUi.children = [];
      Live.sync();
      render();
      return;
    }

    profile = profile || {};
    var uid = user.uid;
    var isNewSession = ACTIVE_STATE_UID !== uid;
    ACTIVE_STATE_UID = uid;
    if (isNewSession || !S) S = loadState(uid);

    S.settings = S.settings || {};
    S.profile = S.profile || {};
    if (!S.settings.channel) S.settings.channel = DEFAULT_SETTINGS.channel;
    if (S.trip && (!S.trip.itinerary || !S.trip.dest)) S.trip = null;
    S.role = profile.role === 'parent' ? 'familia' : 'estudiante';
    S.profile.name = profile.name || '';
    S.profile.accountRole = profile.role;
    S.onboarded = true;
    onbDraft.role = S.role;

    if (profile.role === 'parent') {
      var pending = AuthService.listChildren();
      if (pending && typeof pending.then === 'function') {
        pending.then(function (children) {
          if (AuthService.user && AuthService.user.uid === uid &&
              children && children.length && !S.profile.studentName) {
            S.profile.studentName = children[0].name;
            save(true);
          }
        }).catch(function () {});
      }
    }

    save(true);
    render();

    if (isNewSession) {
      var needsConsent = S.role !== 'familia' && (!S.consent || S.consent.v !== CONSENT_VERSION);
      var needsTutorial = !(S.tutorial && S.tutorial.v >= TUTORIAL_VERSION);
      if (needsConsent) {
        setTimeout(function () {
          if (ACTIVE_STATE_UID !== uid) return;
          openSheet(consentSheet(function () {
            render();
            if (needsTutorial) Tutorial.start();
          }));
        }, 400);
      } else if (needsTutorial) {
        Tutorial.start();
      }
    }

    Live.sync();
    Trip.restore();
    if (S.trip && S.trip.status === 'running') render();

    if (!window.safeGoResumeBound) {
      window.safeGoResumeBound = true;
      setInterval(function () {
        try {
          if (S && S.trip && currentTab === 'trip' && !stack.length) updateTripPanel();
        } catch (e) { console.error('intervalo viaje', e); }
      }, 30000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) onResume(); });
    }
  }

  function init() {
    S = defaultState();
    AuthService.init(function (user, profile) {
      try { handleAuth(user, profile); } catch (e) { showFatal(e); }
    });
  }

  window.addEventListener('error', function (e) { console.error('Error global', e.message, e.error); });
  window.addEventListener('unhandledrejection', function (e) { console.error('Promesa sin capturar', e.reason); });
  try { init(); } catch (e) { showFatal(e); }
})();