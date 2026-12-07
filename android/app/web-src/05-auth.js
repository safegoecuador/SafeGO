  /* ---------------- Cuentas Firebase ---------------- */
  var AuthService = {
    ready: false,
    configured: false,
    user: null,
    profile: null,
    error: '',
    auth: null,
    db: null,
    functions: null,
    onState: null,
    activatingUid: '',
    activationPromise: null,
    init: function (onState) {
      var config = window.SAFEGO_FIREBASE_CONFIG || {};
      this.onState = onState;
      this.configured = !!(window.firebase && config.apiKey && config.authDomain && config.projectId && config.appId);
      if (!this.configured) {
        this.ready = true;
        this.error = 'Completa firebase-config.js y despliega las funciones de Firebase para activar las cuentas.';
        onState(null, null, this.error);
        return;
      }
      try {
        if (!firebase.apps.length) firebase.initializeApp(config);
        this.auth = firebase.auth();
        this.db = firebase.firestore();
        this.functions = firebase.app().functions('southamerica-east1');
        var self = this;
        this.auth.onAuthStateChanged(function (user) {
          if (!user) {
            self.user = null;
            self.profile = null;
            self.ready = true;
            self.error = '';
            onState(null, null, '');
            return;
          }
          self.activate(user).catch(function (error) {
            var message = error.message || 'No se pudo cargar el perfil.';
            self.error = message;
            console.error('No se pudo activar el perfil SafeGo:', error);
            self.auth.signOut().then(function () {
              toast(message, 5000);
            }, function (signOutError) {
              console.error('No se pudo cerrar la sesión sin perfil:', signOutError);
              toast(message, 5000);
            });
          });
        }, function (error) {
          self.ready = true;
          self.error = error.message || 'No se pudo comprobar la sesión.';
          onState(null, null, self.error);
        });
      } catch (error) {
        this.ready = true;
        this.configured = false;
        this.error = error.message || 'No se pudo iniciar Firebase.';
        onState(null, null, this.error);
      }
    },
    activate: function (user) {
      var self = this;
      if (this.user && this.user.uid === user.uid && this.profile) return Promise.resolve(this.profile);
      if (this.activatingUid === user.uid && this.activationPromise) return this.activationPromise;
      this.activatingUid = user.uid;
      this.activationPromise = this.db.collection('users').doc(user.uid).get().then(function (snapshot) {
        if (!snapshot.exists) throw new Error('La cuenta no tiene un perfil SafeGo. Vuelve a registrarte o contacta al equipo.');
        var profile = snapshot.data();
        if (['parent', 'student', 'adult'].indexOf(profile.role) < 0 || !profile.name) throw new Error('El perfil de la cuenta no es válido. Contacta al equipo SafeGo.');
        self.user = user;
        self.profile = profile;
        self.ready = true;
        self.error = '';
        self.onState(user, self.profile, '');
        return self.profile;
      });
      return this.activationPromise.then(function (profile) {
        self.activatingUid = '';
        self.activationPromise = null;
        return profile;
      }, function (error) {
        self.activatingUid = '';
        self.activationPromise = null;
        throw error;
      });
    },
    register: function (functionName, profileData, email, password) {
      var self = this;
      if (!this.configured) return Promise.reject(new Error(this.error || 'Firebase no está configurado.'));
      var registration = Object.assign({}, profileData, { email: email, password: password });
      return this.call(functionName, registration).then(function (result) {
        if (!result || !result.customToken) throw new Error('El servidor no pudo iniciar la sesión.');
        return self.auth.signInWithCustomToken(result.customToken).then(function (credential) {
          return self.activate(credential.user).then(function () { return result; });
        });
      });
    },
    createChildInvite: function (childId) {
      if (!this.user || !this.profile || this.profile.role !== 'parent') return Promise.reject(new Error('Solo una cuenta familiar puede generar invitaciones.'));
      return this.call('createChildInvite', { childId: childId });
    },
    call: function (name, data) {
      if (!this.configured || !this.functions) return Promise.reject(new Error(this.error || 'Firebase no está configurado.'));
      return this.functions.httpsCallable(name)(data || {}).then(function (result) { return result.data; });
    },
    signIn: function (email, password) {
      if (!this.configured) return Promise.reject(new Error(this.error || 'Firebase no está configurado.'));
      return this.auth.signInWithEmailAndPassword(email, password);
    },
    resetPassword: function (email) {
      if (!this.configured) return Promise.reject(new Error(this.error || 'Firebase no está configurado.'));
      return this.auth.sendPasswordResetEmail(email);
    },
    signOut: function () {
      return this.auth ? this.auth.signOut() : Promise.resolve();
    },
    listChildren: function () {
      if (!this.user || !this.profile || this.profile.role !== 'parent') return Promise.resolve([]);
      return this.db.collection('children').where('parentUid', '==', this.user.uid).get().then(function (snapshot) {
        return snapshot.docs.map(function (doc) { return Object.assign({ id: doc.id }, doc.data()); });
      });
    }
  };