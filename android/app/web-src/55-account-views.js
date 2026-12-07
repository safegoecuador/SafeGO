  /* ---------------- Acceso y cuentas ---------------- */
  var AccountUi = {
    screen: 'welcome',
    role: '',
    invites: [],
    children: [],
    values: {},
    nextChildId: 2,
    back: function () {
      if (this.screen === 'register' && this.role) {
        this.role = '';
        this.children = [];
      } else {
        this.screen = 'welcome';
        this.role = '';
      }
      this.values = {};
    },
    errorText: function (error) {
      var code = error && error.code || '';
      if (code === 'auth/invalid-email' || code === 'functions/invalid-argument') return error.message || 'Revisa los datos ingresados.';
      if (code === 'auth/email-already-in-use' || code === 'functions/already-exists') return 'Ese correo ya tiene una cuenta. Inicia sesión.';
      if (code === 'auth/weak-password') return 'La contraseña debe tener 12 caracteres o más, con mayúscula, minúscula, número y símbolo.';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'Correo o contraseña incorrectos.';
      if (code === 'auth/too-many-requests') return 'Hubo varios intentos. Espera un momento y vuelve a probar.';
      if (code.indexOf('functions/') === 0 && error && error.message) return error.message;
      return error && error.message || 'No se pudo completar la solicitud. Revisa tu conexión e inténtalo de nuevo.';
    },
    strongPassword: function (password) {
      return typeof password === 'string' && password.length >= 12 && password.length <= 128
        && /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && /[^A-Za-z0-9\s]/.test(password);
    },
    formField: function (label, id, type, placeholder, autocomplete) {
      return '<label class="field"><span>' + label + '</span><input class="input" id="' + id + '" type="' + type + '"' +
        (placeholder ? ' placeholder="' + placeholder + '"' : '') + (autocomplete ? ' autocomplete="' + autocomplete + '"' : '') +
        ' value="' + esc(this.values[id] || '') + '" required></label>';
    },
    childFields: function () {
      if (!this.children.length) this.children.push({ id: 1 });
      return this.children.map(function (child, index) {
        return '<div class="auth-child-row"><div class="row between"><b>Hijo/a ' + (index + 1) + '</b>' +
          (index ? '<button class="icon-btn" type="button" data-remove-child="' + child.id + '" aria-label="Quitar hijo/a">' + icon('trash') + '</button>' : '') + '</div>' +
          '<label class="field"><span>Nombre completo</span><input class="input" id="childName' + child.id + '" type="text" placeholder="Ej.: Mateo Pérez" autocomplete="name" value="' + esc(child.name || '') + '" required></label>' +
          '<label class="field"><span>Correo personal</span><input class="input" id="childEmail' + child.id + '" type="email" placeholder="hijo@correo.com" autocomplete="email" value="' + esc(child.email || '') + '" required></label>' +
          '<label class="field"><span>Fecha de nacimiento</span><input class="input" id="childBirth' + child.id + '" type="date" max="' + todayForDateInput() + '" autocomplete="bday" value="' + esc(child.birthDate || '') + '" required></label></div>';
      }).join('');
    },
    readChildren: function (root) {
      this.children.forEach(function (child) {
        var name = $('#childName' + child.id, root), email = $('#childEmail' + child.id, root), birthDate = $('#childBirth' + child.id, root);
        child.name = name ? name.value : '';
        child.email = email ? email.value : '';
        child.birthDate = birthDate ? birthDate.value : '';
      });
    },
    syncForm: function (root) {
      this.values = {};
      $$('input', root).forEach(function (input) {
        if (input.id && input.id.indexOf('child') !== 0) AccountUi.values[input.id] = input.value;
      });
    },
    hero: function (title, copy) {
      return '<div class="auth-hero"><div class="onb-brand"><span class="onb-logo"><img src="img/logo.webp" alt="SafeGo"></span><span>SAFEGO <small>MUÉVETE CON CONFIANZA</small></span></div>' +
        '<h1>' + title + '</h1><p>' + copy + '</p></div>';
    },
    configNotice: function () {
      return AuthService.configured ? '' : '<div class="auth-config-note" role="status">' + esc(AuthService.error || 'Firebase aún no está configurado.') + '</div>';
    },
    html: function () {
      var content = '';
      if (this.screen === 'welcome') {
        return '<div class="auth-view">' + this.hero('Tu viaje empieza aquí.', 'Accede a tus rutas y mantén a tu familia conectada.') +
          '<div class="auth-panel"><span class="onb-overline">SAFEGO</span><h2>Bienvenido/a</h2><p class="sub">Inicia sesión o crea una cuenta para continuar.</p>' +
          '<button class="btn block onb-primary" id="authRegister">Crear cuenta</button><button class="btn btn-ghost block" id="authLogin">Iniciar sesión</button>' +
          '<p class="onb-local-note">' + icon('shield', 'width="15" height="15"') + ' Tus datos de cuenta se guardan en Firebase.</p></div>' +
          this.configNotice() + '</div>';
      }
      if (this.screen === 'register' && !this.role) {
        content = '<span class="onb-overline">NUEVA CUENTA</span><h2>¿Cómo usarás SafeGo?</h2><p class="sub">Elige el perfil que corresponda.</p>' +
          '<button class="choice" data-account-role="parent">' + icon('heart') + '<div><b>Padre, madre o representante</b><div class="sub small">Registra a tus hijos y crea sus invitaciones.</div></div></button>' +
          '<button class="choice" data-account-role="student">' + icon('school') + '<div><b>Estudiante</b><div class="sub small">Necesitarás el código de tu representante.</div></div></button>' +
          '<button class="choice" data-account-role="adult">' + icon('users') + '<div><b>Adulto independiente · 18+</b><div class="sub small">Crea tu perfil personal, sin invitación.</div></div></button>' +
          '<button class="btn btn-ghost block" id="authBackWelcome">Volver</button>';
        return '<div class="auth-view">' + this.hero('Crea tu cuenta.', 'Un perfil para cada persona, con acceso protegido.') + '<div class="auth-panel">' + content + '</div>' + this.configNotice() + '</div>';
      }
      if (this.screen === 'login') {
        content = '<span class="onb-overline">ACCESO</span><h2>Iniciar sesión</h2><p class="sub">Entra con el correo y la contraseña de tu cuenta.</p>' +
          '<form id="authForm" novalidate>' + this.formField('Correo electrónico', 'authEmail', 'email', 'nombre@correo.com', 'email') +
          this.formField('Contraseña', 'authPassword', 'password', 'Tu contraseña', 'current-password') +
          '<div class="auth-message" id="authMessage" role="status" aria-live="polite"></div>' +
          '<button class="btn block onb-primary" id="authSubmit" type="submit">Iniciar sesión</button></form>' +
          '<button class="btn btn-ghost block" id="authForgot">Olvidé mi contraseña</button><button class="btn btn-ghost block" id="authToRegister">Crear cuenta</button>';
      } else if (this.screen === 'reset') {
        content = '<span class="onb-overline">RECUPERACIÓN</span><h2>Restablecer contraseña</h2><p class="sub">Te enviaremos un enlace al correo de tu cuenta.</p>' +
          '<form id="authForm" novalidate>' + this.formField('Correo electrónico', 'authEmail', 'email', 'nombre@correo.com', 'email') +
          '<div class="auth-message" id="authMessage" role="status" aria-live="polite"></div><button class="btn block" id="authSubmit" type="submit">Enviar enlace</button></form>';
      } else if (this.screen === 'register') {
        var title = this.role === 'parent' ? 'Cuenta familiar' : this.role === 'student' ? 'Cuenta de estudiante' : 'Cuenta adulta';
        content = '<span class="onb-overline">REGISTRO</span><h2>' + title + '</h2><form id="authForm" novalidate>';
        if (this.role !== 'student') content += this.formField('Nombre completo', 'authName', 'text', 'Ej.: Ana Pérez', 'name');
        content += this.formField('Correo electrónico', 'authEmail', 'email', 'nombre@correo.com', 'email');
        content += this.formField('Contraseña', 'authPassword', 'password', '12+ caracteres, mayúscula, número y símbolo', 'new-password');
        content += '<p class="sub small">Usa 12 caracteres o más, con mayúscula, minúscula, número y símbolo.</p>';
        content += this.formField('Confirmar contraseña', 'authPasswordConfirm', 'password', 'Repite la contraseña', 'new-password');
        if (this.role === 'student') {
          content += this.formField('Código de invitación', 'authInviteCode', 'text', 'SG-0123456789ABCDEF01234567', 'off');
          content += '<p class="sub small">Usa el correo que registró tu representante y pídele el código de un solo uso (vence en 7 días).</p>';
        } else {
          content += '<label class="field"><span>Tu fecha de nacimiento</span><input class="input" id="authBirthDate" type="date" max="' + todayForDateInput() + '" autocomplete="bday" value="' + esc(this.values.authBirthDate || '') + '" required></label>';
        }
        if (this.role === 'parent') {
          content += '<h3 class="auth-section-title">Hijos menores de 18</h3><p class="sub small">Cada hijo tendrá un código privado y de un solo uso.</p>' + this.childFields() +
            '<button class="btn btn-ghost block" type="button" id="authAddChild">' + icon('plus') + 'Agregar otro hijo/a</button>';
        }
        content += '<div class="auth-message" id="authMessage" role="status" aria-live="polite"></div>' +
          '<button class="btn block onb-primary" id="authSubmit" type="submit">Crear cuenta</button></form>';
      }
      return '<div class="auth-view">' + this.hero('Muévete con confianza.', 'Completa tus datos para proteger tu cuenta.') + '<div class="auth-panel">' + content +
        '<button class="btn btn-ghost block" id="authBack">Volver</button></div>' + this.configNotice() + '</div>';
    },
    bind: function (root) {
      var self = this;
      var reg = $('#authRegister', root), login = $('#authLogin', root), backWelcome = $('#authBackWelcome', root);
      if (reg) reg.onclick = function () { self.screen = 'register'; self.role = ''; self.children = []; self.values = {}; self.nextChildId = 2; render(); };
      if (login) login.onclick = function () { self.screen = 'login'; self.values = {}; render(); };
      if (backWelcome) backWelcome.onclick = function () { self.back(); render(); };
      $$('[data-account-role]', root).forEach(function (button) {
        button.onclick = function () {
          self.role = button.getAttribute('data-account-role');
          self.children = [{ id: 1 }];
          self.values = {};
          self.nextChildId = 2;
          render();
        };
      });
      var back = $('#authBack', root);
      if (back) back.onclick = function () { self.back(); render(); };
      var toRegister = $('#authToRegister', root);
      if (toRegister) toRegister.onclick = function () { self.screen = 'register'; self.role = ''; self.values = {}; self.children = []; render(); };
      var forgot = $('#authForgot', root);
      if (forgot) forgot.onclick = function () { self.screen = 'reset'; self.values = {}; render(); };
      var addChild = $('#authAddChild', root);
      if (addChild) addChild.onclick = function () {
        self.syncForm(root);
        self.readChildren(root);
        self.children.push({ id: self.nextChildId++ });
        render();
      };
      $$('[data-remove-child]', root).forEach(function (button) {
        button.onclick = function () {
          self.syncForm(root);
          self.readChildren(root);
          var id = +button.getAttribute('data-remove-child');
          self.children = self.children.filter(function (child) { return child.id !== id; });
          render();
        };
      });
      var form = $('#authForm', root);
      if (form) form.onsubmit = function (event) { event.preventDefault(); self.submit(root); };
    },
    showMessage: function (root, message, isError) {
      var target = $('#authMessage', root);
      if (target) { target.textContent = message; target.classList.toggle('error', !!isError); }
    },
    setBusy: function (root, busy) {
      var button = $('#authSubmit', root);
      if (button) { button.disabled = busy; button.textContent = busy ? 'Un momento…' : (this.screen === 'login' ? 'Iniciar sesión' : this.screen === 'reset' ? 'Enviar enlace' : 'Crear cuenta'); }
    },
    submit: function (root) {
      var self = this;
      var email = ($('#authEmail', root).value || '').trim().toLowerCase();
      if (this.screen === 'reset') {
        if (!email) { this.showMessage(root, 'Escribe el correo de tu cuenta.', true); return; }
        this.setBusy(root, true);
        AuthService.resetPassword(email).then(function () {
          self.setBusy(root, false);
          self.showMessage(root, 'Revisa tu correo para restablecer la contraseña.', false);
        }).catch(function (error) { self.setBusy(root, false); self.showMessage(root, self.errorText(error), true); });
        return;
      }
      if (this.screen === 'login') {
        var loginPassword = $('#authPassword', root).value;
        if (!email || !loginPassword) { this.showMessage(root, 'Completa el correo y la contraseña.', true); return; }
        this.setBusy(root, true);
        AuthService.signIn(email, loginPassword).catch(function (error) {
          self.setBusy(root, false);
          self.showMessage(root, self.errorText(error), true);
        });
        return;
      }

      var name = this.role === 'student' ? '' : ($('#authName', root).value || '').trim();
      var password = $('#authPassword', root).value;
      var confirmation = $('#authPasswordConfirm', root).value;
      if (this.role !== 'student' && name.length < 2) { this.showMessage(root, 'Escribe tu nombre completo.', true); return; }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.showMessage(root, 'Escribe un correo válido.', true); return; }
      if (!this.strongPassword(password)) { this.showMessage(root, 'Usa 12 caracteres o más, con mayúscula, minúscula, número y símbolo.', true); return; }
      if (password !== confirmation) { this.showMessage(root, 'Las contraseñas no coinciden.', true); return; }

      var functionName, payload = { name: name };
      if (this.role === 'student') {
        payload.code = ($('#authInviteCode', root).value || '').trim().toUpperCase();
        if (!/^SG-[A-F0-9]{24}$/.test(payload.code)) { this.showMessage(root, 'Escribe el código de invitación que generó tu representante.', true); return; }
        functionName = 'redeemStudentInvitation';
      } else {
        payload.birthDate = $('#authBirthDate', root).value;
        var age = ageFromBirthDate(payload.birthDate);
        if (age === null) { this.showMessage(root, 'Ingresa una fecha de nacimiento válida.', true); return; }
        if (this.role === 'adult' && age < 18) { this.showMessage(root, 'El perfil adulto independiente es solo para mayores de 18 años.', true); return; }
        if (this.role === 'parent') {
          if (age < 18) { this.showMessage(root, 'La cuenta de padre o representante requiere ser mayor de 18 años.', true); return; }
          this.readChildren(root);
          payload.children = this.children.map(function (child) { return { name: (child.name || '').trim(), email: (child.email || '').trim().toLowerCase(), birthDate: child.birthDate }; });
          if (!payload.children.length || payload.children.some(function (child) {
            return child.name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(child.email) || ageFromBirthDate(child.birthDate) === null;
          })) {
            this.showMessage(root, 'Completa el nombre, correo personal y fecha de nacimiento de cada hijo/a.', true); return;
          }
          if (payload.children.some(function (child) { return child.email === email; }) || new Set(payload.children.map(function (child) { return child.email; })).size !== payload.children.length) {
            this.showMessage(root, 'Cada hijo debe tener un correo personal distinto al tuyo y al de sus hermanos.', true); return;
          }
          if (payload.children.some(function (child) { return ageFromBirthDate(child.birthDate) >= 18; })) {
            this.showMessage(root, 'Los hijos de 18 años o más deben registrarse como adultos independientes.', true); return;
          }
          functionName = 'registerParent';
        } else functionName = 'registerAdult';
      }

      this.setBusy(root, true);
      AuthService.register(functionName, payload, email, password).then(function (result) {
        self.setBusy(root, false);
        self.error = '';
        self.values = {};
        self.children = [];
        self.role = '';
        if (result && result.invites) self.invites = result.invites;
        if (result && result.role === 'parent') {
          currentTab = 'more';
          stack = ['account'];
          if ($('#tutorial')) Tutorial.close();
          render();
        }
      }).catch(function (error) {
        self.setBusy(root, false);
        self.showMessage(root, self.errorText(error), true);
      });
    },
    accountHtml: function () {
      var profile = AuthService.profile || {};
      var role = profile.role === 'parent' ? 'Padre, madre o representante' : profile.role === 'adult' ? 'Adulto independiente' : 'Estudiante';
      var html = '<div class="row between"><div><span class="onb-overline">MI CUENTA</span><h1>' + esc(profile.name || 'SafeGo') + '</h1><p class="sub">' + esc(AuthService.user && AuthService.user.email || '') + '</p></div>' +
        '<button class="icon-btn" id="accountSignOut" aria-label="Cerrar sesión" title="Cerrar sesión">' + icon('back') + '</button></div>' +
        '<div class="card flat"><div class="row"><div class="ic">' + icon(profile.role === 'parent' ? 'heart' : profile.role === 'adult' ? 'users' : 'school') + '</div><div><b>' + role + '</b><div class="sub small">Tu estado de cuenta SafeGo</div></div></div></div>';
      if (profile.role === 'parent') html += '<h2>Perfiles de tus hijos</h2><p class="sub">Los códigos caducan en 7 días y se pueden usar una sola vez.</p><div id="accountChildren"><p class="sub">Cargando perfiles…</p></div>';
      html += '<button class="btn btn-ghost block" id="accountSignOutText">Cerrar sesión</button>';
      return html;
    },
    paintChildren: function (root) {
      var target = $('#accountChildren', root);
      if (!target) return;
      if (!this.children.length) { target.innerHTML = '<div class="empty">No hay perfiles familiares.</div>'; return; }
      target.innerHTML = this.children.map(function (child) {
        var invite = AccountUi.invites.find(function (item) { return item.childId === child.id; });
        return '<div class="auth-child-account"><div class="row between"><div><b>' + esc(child.name) + '</b><div class="sub small">' + esc(child.email || '') + ' · ' + (child.status === 'linked' ? 'Cuenta vinculada' : 'Pendiente de registro') + '</div></div>' +
          (child.status === 'pending' ? '<button class="btn sm" data-make-invite="' + esc(child.id) + '">' + icon('key') + (invite ? 'Nuevo código' : 'Generar código') + '</button>' : '') + '</div>' +
          (invite ? '<div class="auth-code">' + esc(invite.code) + '</div><button class="btn btn-ghost sm" data-copy-invite="' + esc(child.id) + '" title="Copiar código">Copiar código</button>' : '') + '</div>';
      }).join('');
      $$('[data-make-invite]', target).forEach(function (button) {
        button.onclick = function () {
          var childId = button.getAttribute('data-make-invite');
          button.disabled = true;
          AuthService.createChildInvite(childId).then(function (invite) {
            AccountUi.invites = AccountUi.invites.filter(function (item) { return item.childId !== childId; });
            AccountUi.invites.push(invite);
            AccountUi.paintChildren(root);
          }).catch(function (error) { button.disabled = false; toast(AccountUi.errorText(error), 4000); });
        };
      });
      $$('[data-copy-invite]', target).forEach(function (button) {
        button.onclick = function () {
          var invite = AccountUi.invites.find(function (item) { return item.childId === button.getAttribute('data-copy-invite'); });
          if (invite) Bridge.copy(invite.code);
        };
      });
    }
  };

  VIEWS.auth = {
    title: function () { return AccountUi.screen === 'welcome' ? 'SafeGo' : AccountUi.screen === 'login' ? 'Iniciar sesión' : 'Crear cuenta'; },
    html: function () { return AccountUi.html(); },
    bind: function (root) { AccountUi.bind(root); }
  };
  VIEWS.account = {
    sub: true,
    title: function () { return 'Mi cuenta'; },
    html: function () { return AccountUi.accountHtml(); },
    bind: function (root) {
      var signOut = function () { AuthService.signOut().catch(function (error) { toast(AccountUi.errorText(error)); }); };
      $('#accountSignOut', root).onclick = signOut;
      $('#accountSignOutText', root).onclick = signOut;
      if (AuthService.profile && AuthService.profile.role === 'parent') {
        AuthService.listChildren().then(function (children) { AccountUi.children = children; AccountUi.paintChildren(root); })
          .catch(function (error) { var target = $('#accountChildren', root); if (target) target.textContent = AccountUi.errorText(error); });
      }
    }
  };