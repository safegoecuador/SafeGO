  /* ---------------- Puente nativo con alternativas web ---------------- */
  var callbacks = {};
  var cbSeq = 0;
  function registerCb(fn, timeoutMs, onTimeout) {
    var id = 'cb' + (++cbSeq);
    var timer = null;
    callbacks[id] = function (res) {
      if (timer) clearTimeout(timer);
      delete callbacks[id];
      try { fn(res); } catch (e) { console.error('Error en callback ' + id, e); }
    };
    if (timeoutMs) {
      timer = setTimeout(function () {
        if (callbacks[id]) {
          delete callbacks[id];
          try { (onTimeout || fn)({ ok: false, error: 'timeout' }); }
          catch (e) { console.error('Error en timeout ' + id, e); }
        }
      }, timeoutMs);
    }
    return id;
  }
  function call(name) {
    var args = Array.prototype.slice.call(arguments, 1);
    try {
      if (IS_NATIVE && typeof N[name] === 'function') return N[name].apply(N, args);
    } catch (e) { console.error('Error nativo en ' + name, e); }
    return undefined;
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function webCopy(text, okMsg) {
    function done(ok) { toast(ok ? okMsg : 'No se pudo copiar'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); },
        function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  }

  var wakeLock = null;

  var Bridge = {
    getLocation: function (cb) {
      if (IS_NATIVE) {
        var id = registerCb(cb, 20000);
        call('getLocation', id);
        return;
      }
      if (!navigator.geolocation) { cb({ ok: false, error: 'sin-gps' }); return; }
      navigator.geolocation.getCurrentPosition(function (p) {
        cb({ ok: true, data: { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() } });
      }, function (err) { cb({ ok: false, error: (err && err.message) || 'error' }); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    },
    httpGet: function (url, cb) {
      if (IS_NATIVE) {
        var id = registerCb(cb, 20000);
        call('httpGet', url, id);
        return;
      }
      fetch(url).then(function (r) {
        return r.text().then(function (t) { return { ok: r.ok, data: { status: r.status, body: t } }; });
      }).then(
        function (res) { cb(res); },
        function (e) { cb({ ok: false, error: String(e) }); }
      );
    },
    permissions: function () {
      var r = call('permissionStatus');
      if (r) { try { return JSON.parse(r); } catch (e) { /* nada */ } }
      return { location: true, notifications: true, sms: false, web: !IS_NATIVE };
    },
    requestPermissions: function (list, cb) {
      if (!IS_NATIVE) { cb && cb({ ok: true, data: Bridge.permissions() }); return; }
      var id = registerCb(function (res) { cb && cb(res); }, 120000);
      call('requestPermissions', id, JSON.stringify(list));
    },
    sendSms: function (phones, text, cb) {
      phones = (Array.isArray(phones) ? phones : []).map(normalizePhone).filter(Boolean);
      if (!phones.length) { cb && cb({ ok: false, error: 'sin-contactos' }); return; }
      if (IS_NATIVE) {
        var id = registerCb(function (res) { cb && cb(res); }, 60000);
        call('sendSms', id, JSON.stringify(phones), text);
        return;
      }
      window.location.href = 'sms:' + phones.map(function (p) { return '+' + p; }).join(',') +
        '?body=' + encodeURIComponent(text);
      cb && cb({ ok: true, data: { sent: phones.length, manual: true } });
    },
    whatsapp: function (phone, text) {
      var p = normalizePhone(phone);
      if (!p) { toast('Número no válido'); return; }
      if (IS_NATIVE) { call('whatsapp', p, text); return; }
      window.open('https://wa.me/' + p + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    },
    share: function (text) {
      if (IS_NATIVE) { call('share', text); return; }
      if (navigator.share) navigator.share({ text: text }).catch(function () {});
      else webCopy(text, 'Copiado al portapapeles');
    },
    dial: function (phone) {
      var p = String(phone).replace(/[^\d+]/g, '');
      if (!p) return;
      if (IS_NATIVE) { call('dial', p); return; }
      window.location.href = 'tel:' + p;
    },
    openUrl: function (url) {
      if (IS_NATIVE) call('openUrl', url);
      else window.open(url, '_blank', 'noopener');
    },
    vibrate: function (ms) {
      if (IS_NATIVE) { call('vibrate', JSON.stringify(ms)); return; }
      if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* nada */ } }
    },
    notify: function (title, text) {
      if (IS_NATIVE) { call('notify', title, text); return; }
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification(title, { body: text });
        }
      } catch (e) { /* nada */ }
    },
    keepScreenOn: function (on) {
      if (IS_NATIVE) { call('keepScreenOn', !!on); return; }
      try {
        if (on && navigator.wakeLock && !wakeLock) {
          navigator.wakeLock.request('screen').then(function (l) {
            wakeLock = l;
            l.addEventListener('release', function () { wakeLock = null; });
          }).catch(function () {});
        } else if (!on && wakeLock) {
          wakeLock.release().catch(function () {});
          wakeLock = null;
        }
      } catch (e) { /* nada */ }
    },
    battery: function () {
      var r = call('battery');
      return (typeof r === 'number' && isFinite(r)) ? r : -1;
    },
    copy: function (text) {
      if (IS_NATIVE) { call('copy', text); toast('Copiado'); return; }
      webCopy(text, 'Copiado');
    },
    online: function () {
      var r = call('isOnline');
      if (r === undefined) return navigator.onLine !== false;
      return !!r;
    }
  };

  /* Eventos que llegan desde Android */
  window.TS = {
    onNative: function (type, json) {
      var data = null;
      try { data = typeof json === 'string' ? JSON.parse(json) : json; } catch (e) { data = json; }
      try {
        if (type === 'cb') { if (data && callbacks[data.id]) callbacks[data.id](data); }
        else if (type === 'trip') Trip.onNativeEvent(data);
        else if (type === 'resume') onResume();
        else if (type === 'online') renderOfflineBar();
      } catch (e) { console.error('onNative', type, e); }
    },
    onBack: function () { return goBack(); },
    debugState: function () { return S; }
  };