  /* ---------------- Bienvenida ---------------- */
  var onbStep = 0;
  var onbDraft = { role: 'estudiante', name: '', studentName: '', birthDate: '', isMinor: false, invited: false, cName: '', cPhone: '', cRel: '' };
  function todayForDateInput() {
    var today = new Date();
    return today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());
  }
  function ageFromBirthDate(value) {
    var parts = String(value || '').split('-');
    if (parts.length !== 3) return null;
    var year = +parts[0], month = +parts[1], day = +parts[2];
    var birth = new Date(year, month - 1, day);
    var today = new Date();
    if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day || birth > today) return null;
    var age = today.getFullYear() - year;
    if (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)) age--;
    return age;
  }
  VIEWS.onboarding = {
    title: function () { return 'Bienvenida'; },
    html: function () {
      var d = onbDraft;
      if (onbStep === 0) {
        return '<div class="onb onb-welcome"><div class="onb-hero">' +
          '<div class="onb-brand"><span class="onb-logo"><img src="img/logo.webp" alt="SafeGo"></span><span>SAFEGO <small>MUÉVETE CON CONFIANZA</small></span></div>' +
          '<span class="onb-pill">' + icon('shield', 'width="15" height="15"') + ' Tu seguridad, primero</span>' +
          '<h1>Tu camino,<br><em>más tranquilo.</em></h1>' +
          '<p>Planifica tu viaje por Quito y mantén a tu familia al tanto, paso a paso.</p>' +
          '<div class="onb-benefits"><span>' + icon('route') + 'Rutas claras</span><span>' + icon('users') + 'Acompañamiento familiar</span></div>' +
          '</div><div class="onb-entry-card"><span class="onb-overline">EMPECEMOS</span><h2>Prepara tu perfil</h2>' +
          '<p class="sub">Unos pasos rápidos para adaptar SafeGo a tus viajes.</p>' +
          '<button class="btn block onb-primary" id="next">Continuar <span aria-hidden="true">→</span></button>' +
          '<p class="onb-local-note">' + icon('shield', 'width="15" height="15"') + ' Tus viajes se guardan en este teléfono; tu cuenta y las invitaciones, en Firebase.</p>' +
          '</div><p class="onb-footnote">Rutas de Bus, Trolebús, Ecovía y Metro de Quito.</p></div>';
      }
      if (onbStep === 1) {
        return '<div class="onb"><h1>¿Quién usará la app?</h1><p class="sub">Puedes cambiarlo luego en Ajustes.</p>' +
          '<button class="choice ' + (d.role === 'estudiante' ? 'sel' : '') + '" data-role="estudiante">' + icon('school') + '<div><b>Soy estudiante</b><div class="sub small">Viajo solo/a y quiero rutas claras y avisar al llegar.</div></div></button>' +
          '<button class="choice ' + (d.role === 'familia' ? 'sel' : '') + '" data-role="familia">' + icon('heart') + '<div><b>Soy madre, padre o representante</b><div class="sub small">Quiero planificar su ruta y recibir los avisos.</div></div></button>' +
          '<button class="btn block" id="next">Continuar</button></div>';
      }
      if (onbStep === 2) {
        var fam = d.role === 'familia';
        return '<div class="onb"><h1>' + (fam ? 'Cuéntanos de tu familia' : '¿Cómo te llamas?') + '</h1>' +
          '<label class="field"><span>Tu nombre</span><input class="input" id="fName" maxlength="40" value="' + esc(d.name) + '" placeholder="Ej.: Ana" autocomplete="name"></label>' +
          (fam ? '<label class="field"><span>Nombre del estudiante</span><input class="input" id="fStudent" maxlength="40" value="' + esc(d.studentName) + '" placeholder="Ej.: Mateo"></label>' : '') +
          '<label class="field"><span>Fecha de nacimiento</span><input class="input" id="fBirthDate" type="date" max="' + todayForDateInput() + '" value="' + esc(d.birthDate) + '" autocomplete="bday"><small class="sub small">Solo verificamos si necesitas una invitación familiar. No guardamos tu fecha.</small></label>' +
          '<p class="sub small">Solo se usa en los mensajes de aviso. Se guarda únicamente en este teléfono.</p>' +
          '<button class="btn block" id="next">Continuar</button></div>';
      }
      if (onbStep === 3) {
        var fam2 = d.role === 'familia';
        if (!fam2 && d.isMinor) {
          return '<div class="onb"><span class="onb-overline">CONFIGURACIÓN FAMILIAR</span><h1>Necesitas una invitación</h1>' +
            '<p class="sub">Para continuar, importa el código SafeGo que generó tu madre, padre o representante desde su perfil familiar.</p>' +
            '<div class="card invite-card"><div class="row"><div class="ic">' + icon('shield') + '</div><div><b>Tu familia configura el acceso</b><div class="sub small">Pídele que abra Familia › Crear código para el estudiante y te lo comparta.</div></div></div></div>' +
            (d.invited ? '<div class="card ok invite-status">' + icon('check') + '<b>Invitación familiar importada</b></div>' : '') +
            '<button class="btn block" id="importInvitation">' + icon('key') + (d.invited ? 'Importar otro código' : 'Importar invitación') + '</button>' +
            '<button class="btn btn-light block" id="next"' + (d.invited ? '' : ' disabled') + '>Continuar</button>' +
            '<p class="sub small">La fecha de nacimiento no se guarda en el teléfono.</p></div>';
        }
        return '<div class="onb"><h1>' + (fam2 ? '¿A quién avisa ' + esc(firstName(d.studentName) || 'el estudiante') + '?' : '¿A quién avisamos cuando llegues?') + '</h1>' +
          '<p class="sub">' + (fam2 ? 'Pon tu número. Lo incluiremos en el código para configurar su teléfono.' : 'Agrega a tu mamá, papá o representante. Puedes añadir más después.') + '</p>' +
          '<label class="field"><span>Nombre</span><input class="input" id="cName" maxlength="40" value="' + esc(d.cName || (fam2 ? d.name : '')) + '" placeholder="Ej.: Mamá"></label>' +
          '<label class="field"><span>Celular</span><input class="input" id="cPhone" type="tel" inputmode="tel" maxlength="20" value="' + esc(d.cPhone) + '" placeholder="09xxxxxxxx"></label>' +
          '<label class="field"><span>Relación</span><input class="input" id="cRel" maxlength="30" value="' + esc(d.cRel || (fam2 ? 'Representante' : '')) + '" placeholder="Ej.: Madre"></label>' +
          '<button class="btn block" id="next">Continuar</button><button class="btn btn-ghost block" id="skip">Lo hago después</button></div>';
      }
      if (onbStep === 4 && d.role !== 'familia') return consentHtml(d.consent !== false, d.cName ? esc(firstName(d.cName)) : null);
      return '<div class="onb"><h1>Permisos para cuidarte</h1>' +
        '<div class="card flat"><b>' + icon('pin', 'width="18" height="18"') + ' Ubicación</b><p class="sub small">Para saber cuándo llegas y avisarte antes de bajar. Solo durante un viaje que tú inicias.</p></div>' +
        '<div class="card flat"><b>' + icon('bell', 'width="18" height="18"') + ' Notificaciones</b><p class="sub small">Para los avisos de transbordo y llegada, con vibración.</p></div>' +
        '<div class="card flat"><b>' + icon('msg', 'width="18" height="18"') + ' SMS (opcional)</b><p class="sub small">Para que el aviso de llegada salga solo, sin abrir WhatsApp. Usa tu saldo de SMS.</p></div>' +
        '<button class="btn block" id="perm">Permitir y terminar</button><button class="btn btn-ghost block" id="finish">Terminar sin permisos</button></div>';
    },
    bind: function (root) {
      var d = onbDraft;
      var next = $('#next', root);
      $$('[data-role]', root).forEach(function (b) { b.onclick = function () { d.role = b.getAttribute('data-role'); render(); }; });
      if (onbStep === 0) {
        next.onclick = function () { onbStep = 1; render(); };
      } else if (onbStep === 1) {
        next.onclick = function () { onbStep = 2; render(); };
      } else if (onbStep === 2) {
        next.onclick = function () {
          d.name = $('#fName', root).value.trim();
          if ($('#fStudent', root)) d.studentName = $('#fStudent', root).value.trim();
          if (!d.name) { toast('Escribe tu nombre'); return; }
          d.birthDate = $('#fBirthDate', root).value;
          var age = ageFromBirthDate(d.birthDate);
          if (age === null) { toast('Ingresa una fecha de nacimiento válida'); return; }
          d.isMinor = age < 18;
          d.invited = false;
          if (d.isMinor && d.role === 'familia') {
            toast('Los menores deben elegir el perfil estudiante y usar una invitación familiar');
            return;
          }
          onbStep = 3; render();
        };
      } else if (onbStep === 3) {
        if (d.role !== 'familia' && d.isMinor) {
          $('#importInvitation', root).onclick = function () { openSheet(importSheet(true)); };
          next.onclick = function () {
            if (!d.invited) { toast('Importa la invitación de tu madre, padre o representante'); return; }
            onbStep = 4; render();
          };
          return;
        }
        next.onclick = function () {
          d.cName = $('#cName', root).value.trim(); d.cPhone = $('#cPhone', root).value.trim(); d.cRel = $('#cRel', root).value.trim();
          if (!d.cName || !validPhone(d.cPhone)) { toast('Revisa el nombre y el número'); return; }
          onbStep = d.role === 'familia' ? 5 : 4; render();
        };
        $('#skip', root).onclick = function () { d.cName = ''; d.cPhone = ''; onbStep = d.role === 'familia' ? 5 : 4; render(); };
      } else if (onbStep === 4 && d.role !== 'familia') {
        bindConsent(root, function (given) { d.consent = given; onbStep = 5; render(); });
      } else {
        var finish = function () {
          if (d.isMinor && (d.role !== 'estudiante' || !d.invited)) {
            onbStep = d.role === 'estudiante' ? 3 : 2;
            render(); toast('Hace falta la invitación de un representante'); return;
          }
          S.role = d.role;
          S.profile.name = d.name;
          S.profile.studentName = d.studentName;
          if (d.role !== 'familia') setConsent(d.consent !== false);
          if (d.cName && validPhone(d.cPhone) && !S.contacts.some(function (c) { return normalizePhone(c.phone) === normalizePhone(d.cPhone); })) {
            S.contacts.push({ id: uid(), name: d.cName, phone: d.cPhone, relation: d.cRel });
          }
          S.onboarded = true;
          save(true);
          go('home');
          Tutorial.start();
        };
        $('#perm', root).onclick = function () { Bridge.requestPermissions(['location', 'notifications', 'sms'], function () { finish(); }); };
        $('#finish', root).onclick = finish;
      }
    }
  };


  /* ---------------- Consentimiento del estudiante ---------------- */
  // Los avisos automáticos (llegada, subida, retraso) comparten la ubicación del estudiante.
  // Solo se activan si el estudiante lo acepta en su propio teléfono.
  var CONSENT_VERSION = 2; // 2: se agregó la ubicación en vivo
  function consentOk() {
    return S.role === 'familia' || !!(S.consent && S.consent.given && S.consent.v === CONSENT_VERSION);
  }
  function setConsent(given) {
    S.consent = { given: !!given, at: Date.now(), v: CONSENT_VERSION };
    save();
    Live.sync();
  }
  function consentHtml(checked, namesHtml) {
    var fam = namesHtml ? namesHtml : S.contacts.length ? S.contacts.map(function (c) { return esc(firstName(c.name)); }).join(', ') : 'tus contactos de confianza';
    return '<div class="onb"><h1>Lo que compartes con tu familia</h1>' +
      '<p class="sub">Tú decides. Esto es lo que recibirán ' + fam + ':</p>' +
      '<div class="card flat"><div class="list">' +
      '<div class="item"><div class="ic">' + icon('bell') + '</div><div class="grow"><b>Avisos en los momentos que importan</b><div class="sub small">Tu familia recibe un SMS cuando subes, cuando haces transbordo, cuando estás por bajar o cerca de tu destino, cuando llegas y si te retrasas (con tu última ubicación).</div></div></div>' +
      '<div class="item"><div class="ic">' + icon('pin') + '</div><div class="grow"><b>Seguimiento en vivo, solo durante tu viaje</b><div class="sub small">Al iniciar cada viaje, tu familia recibe por SMS un enlace para verte en el mapa. Termina cuando llegas o terminas el viaje; fuera de un viaje no se comparte nada. Puedes apagarlo en Familia.</div></div></div>' +
      '<div class="item"><div class="ic">' + icon('alert') + '</div><div class="grow"><b>SOS, solo si tú lo activas</b><div class="sub small">Mantienes presionado el botón y se envía tu ubicación.</div></div></div>' +
      '<div class="item"><div class="ic">' + icon('shield') + '</div><div class="grow"><b>Cifrado durante el viaje</b><div class="sub small">La ubicación en vivo viaja cifrada por ntfy.sh y solo tu familia tiene la clave. Puedes apagarla cuando quieras en Familia o en Más › Ajustes.</div></div></div>' +
      '</div></div>' +
      '<label class="card flat row" style="cursor:pointer"><div class="grow"><b>Acepto compartir estos avisos con mi familia</b><div class="sub small">Si eres menor de 18 años, tu representante debe estar de acuerdo (Ley Orgánica de Protección de Datos Personales).</div></div>' +
      '<span class="switch"><input type="checkbox" id="consentChk" ' + (checked ? 'checked' : '') + '><span></span></span></label>' +
      '<button class="btn block" id="consentOk">Continuar</button>' +
      '<p class="sub small">Si no aceptas, la app igual te guía en el viaje y tú decides cuándo enviar cada mensaje.</p></div>';
  }
  function bindConsent(root, done) {
    $('#consentOk', root).onclick = function () { done($('#consentChk', root).checked); };
  }
  function consentSheet(after) {
    return {
      html: consentHtml(true).replace('<div class="onb">', '<div>'),
      bind: function (root) {
        bindConsent(root, function (given) {
          setConsent(given);
          closeSheet();
          toast(given ? 'Avisos automáticos activados' : 'Avisos automáticos apagados. Tú envías cada mensaje.', 3500);
          if (after) after(given); else render();
        });
      }
    };
  }

