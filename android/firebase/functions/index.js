const crypto = require('crypto');
const admin = require('firebase-admin');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { ageFromBirthDate, cleanName, normalizeEmail, isEmailAddress, emailMatches, isStrongPassword } = require('./validation');

admin.initializeApp();
const db = admin.firestore();
const REGION = 'southamerica-east1';
const INVITE_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const CALLABLE_OPTIONS = {
  region: REGION,
  cors: ['https://appassets.androidplatform.net', 'http://localhost:4173', 'http://127.0.0.1:4173']
};

function requireUser(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Inicia sesión para continuar.');
  return request.auth.uid;
}

function requireCredentials(data) {
  const email = normalizeEmail(data.email);
  const password = typeof data.password === 'string' ? data.password : '';
  if (!isEmailAddress(email)) throw new HttpsError('invalid-argument', 'Escribe un correo válido.');
  if (!isStrongPassword(password)) throw new HttpsError('invalid-argument', 'Usa al menos 12 caracteres con mayúscula, minúscula, número y símbolo.');
  return { email, password };
}

async function createAuthUser(email, password) {
  try {
    return await admin.auth().createUser({ email, password });
  } catch (error) {
    if (error.code === 'auth/email-already-exists') throw new HttpsError('already-exists', 'Ese correo ya tiene una cuenta. Inicia sesión.');
    throw new HttpsError('internal', 'No se pudo crear la cuenta. Inténtalo de nuevo.');
  }
}

function requireName(value, label) {
  const name = cleanName(value);
  if (name.length < 2) throw new HttpsError('invalid-argument', label + ' debe tener al menos 2 caracteres.');
  return name;
}

function requireAge(value, predicate, message) {
  const age = ageFromBirthDate(value);
  if (age === null || !predicate(age)) throw new HttpsError('invalid-argument', message);
  return age;
}

function newInviteCode() {
  return 'SG-' + crypto.randomBytes(12).toString('hex').toUpperCase();
}

function hashInvite(code) {
  return crypto.createHash('sha256').update(code).digest('hex');
}

function requireInviteCode(value) {
  const code = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!/^SG-[A-F0-9]{24}$/.test(code)) throw new HttpsError('invalid-argument', 'El código de invitación no es válido.');
  return code;
}

exports.registerParent = onCall(CALLABLE_OPTIONS, async (request) => {
  const data = request.data || {};
  const credentials = requireCredentials(data);
  const name = requireName(data.name, 'Tu nombre');
  requireAge(data.birthDate, (age) => age >= 18, 'La cuenta de padre o representante requiere ser mayor de 18 años.');
  const inputChildren = data.children;
  if (!Array.isArray(inputChildren) || inputChildren.length < 1 || inputChildren.length > 8) {
    throw new HttpsError('invalid-argument', 'Registra entre 1 y 8 hijos menores de edad.');
  }

  const now = Date.now();
  const children = inputChildren.map((child) => {
    const childName = requireName(child && child.name, 'El nombre de cada hijo');
    const childEmail = normalizeEmail(child && child.email);
    if (!isEmailAddress(childEmail)) throw new HttpsError('invalid-argument', 'Ingresa un correo válido para ' + childName + '.');
    if (childEmail === credentials.email) throw new HttpsError('invalid-argument', 'Cada hijo debe usar su propio correo electrónico.');
    requireAge(child && child.birthDate, (age) => age < 18, childName + ' tiene 18 años o más y debe crear una cuenta de adulto independiente.');
    const childRef = db.collection('children').doc();
    const code = newInviteCode();
    const inviteHash = hashInvite(code);
    return {
      childRef,
      inviteRef: db.collection('invites').doc(inviteHash),
      inviteHash,
      code,
      name: childName,
      email: childEmail,
      birthDate: child.birthDate,
      expiresAt: new Date(now + INVITE_LIFETIME_MS)
    };
  });
  if (new Set(children.map((child) => child.email)).size !== children.length) {
    throw new HttpsError('invalid-argument', 'Cada hijo debe tener un correo electrónico distinto.');
  }
  const authUser = await createAuthUser(credentials.email, credentials.password);
  const uid = authUser.uid;
  const userRef = db.collection('users').doc(uid);

  try {
    const customToken = await admin.auth().createCustomToken(uid);
    await db.runTransaction(async (transaction) => {
      transaction.set(userRef, {
        role: 'parent',
        name,
        email: credentials.email,
        childIds: children.map((child) => child.childRef.id),
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      children.forEach((child) => {
        transaction.set(child.childRef, {
          parentUid: uid,
          name: child.name,
          email: child.email,
          birthDate: child.birthDate,
          status: 'pending',
          activeInviteHash: child.inviteHash,
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        transaction.set(child.inviteRef, {
          parentUid: uid,
          childId: child.childRef.id,
          expiresAt: admin.firestore.Timestamp.fromDate(child.expiresAt),
          usedAt: null,
          revokedAt: null,
          createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
      });
    });
    return {
      customToken,
      role: 'parent',
      name,
      invites: children.map((child) => ({
        childId: child.childRef.id,
        name: child.name,
        email: child.email,
        code: child.code,
        expiresAt: child.expiresAt.toISOString()
      }))
    };
  } catch (error) {
    await admin.auth().deleteUser(uid).catch(() => {});
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('internal', 'No se pudo guardar la cuenta familiar. Inténtalo de nuevo.');
  }
});

exports.registerAdult = onCall(CALLABLE_OPTIONS, async (request) => {
  const data = request.data || {};
  const credentials = requireCredentials(data);
  const name = requireName(data.name, 'Tu nombre');
  requireAge(data.birthDate, (age) => age >= 18, 'El perfil adulto independiente es solo para mayores de 18 años.');
  const authUser = await createAuthUser(credentials.email, credentials.password);
  const uid = authUser.uid;
  const userRef = db.collection('users').doc(uid);
  try {
    const customToken = await admin.auth().createCustomToken(uid);
    await db.runTransaction(async (transaction) => {
      transaction.set(userRef, {
        role: 'adult',
        name,
        email: credentials.email,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
    });
    return { customToken, role: 'adult', name };
  } catch (error) {
    await admin.auth().deleteUser(uid).catch(() => {});
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('internal', 'No se pudo guardar la cuenta adulta. Inténtalo de nuevo.');
  }
});

exports.redeemStudentInvitation = onCall(CALLABLE_OPTIONS, async (request) => {
  const data = request.data || {};
  const credentials = requireCredentials(data);
  const code = requireInviteCode(data.code);
  const inviteRef = db.collection('invites').doc(hashInvite(code));
  const preflight = await inviteRef.get();
  if (!preflight.exists || preflight.data().usedAt || preflight.data().revokedAt || preflight.data().expiresAt.toMillis() < Date.now()) {
    throw new HttpsError('failed-precondition', 'La invitación no existe, ya se usó o venció. Pide otra a tu representante.');
  }
  const preflightChild = await db.collection('children').doc(preflight.data().childId).get();
  if (!preflightChild.exists || !emailMatches(preflightChild.data().email, credentials.email)) {
    throw new HttpsError('permission-denied', 'Usa el correo que tu representante registró para ti.');
  }
  const authUser = await createAuthUser(credentials.email, credentials.password);
  const uid = authUser.uid;
  const userRef = db.collection('users').doc(uid);
  try {
    const customToken = await admin.auth().createCustomToken(uid);
    const result = await db.runTransaction(async (transaction) => {
      const inviteSnapshot = await transaction.get(inviteRef);
      if (!inviteSnapshot.exists) throw new HttpsError('not-found', 'No encontramos esa invitación. Revisa el código con tu padre o representante.');
      const invite = inviteSnapshot.data();
      const childRef = db.collection('children').doc(invite.childId);
      const [childSnapshot] = await Promise.all([transaction.get(childRef)]);
      const childAge = childSnapshot.exists ? ageFromBirthDate(childSnapshot.data().birthDate) : null;
      if (invite.usedAt || invite.revokedAt || invite.expiresAt.toMillis() < Date.now()) {
        throw new HttpsError('failed-precondition', 'La invitación ya se usó o venció. Pide otra a tu representante.');
      }
      if (!childSnapshot.exists || childSnapshot.data().status !== 'pending' || childSnapshot.data().activeInviteHash !== hashInvite(code) || childAge === null || childAge >= 18) {
        throw new HttpsError('failed-precondition', 'La invitación ya no está activa. Pide otra a tu representante.');
      }
      const child = childSnapshot.data();
      if (!emailMatches(child.email, credentials.email)) throw new HttpsError('permission-denied', 'Usa el correo que tu representante registró para ti.');
      transaction.update(inviteRef, { usedAt: admin.firestore.FieldValue.serverTimestamp(), claimedBy: uid });
      transaction.update(childRef, { status: 'linked', studentUid: uid, activeInviteHash: null, birthDate: admin.firestore.FieldValue.delete() });
      transaction.set(userRef, {
        role: 'student',
        name: child.name,
        email: credentials.email,
        parentUid: invite.parentUid,
        childId: invite.childId,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      return { role: 'student', name: child.name };
    });
    return Object.assign({ customToken }, result);
  } catch (error) {
    await admin.auth().deleteUser(uid).catch(() => {});
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('internal', 'No se pudo completar el registro. Inténtalo de nuevo.');
  }
});

exports.createChildInvite = onCall(CALLABLE_OPTIONS, async (request) => {
  const uid = requireUser(request);
  const childId = typeof (request.data && request.data.childId) === 'string' ? request.data.childId : '';
  if (!childId || !/^[A-Za-z0-9]{20}$/.test(childId)) throw new HttpsError('invalid-argument', 'Selecciona un perfil de hijo válido.');
  const userSnapshot = await db.collection('users').doc(uid).get();
  if (!userSnapshot.exists || userSnapshot.data().role !== 'parent') throw new HttpsError('permission-denied', 'Solo la cuenta de padre o representante puede generar invitaciones.');

  const childRef = db.collection('children').doc(childId);
  const code = newInviteCode();
  const inviteHash = hashInvite(code);
  const inviteRef = db.collection('invites').doc(inviteHash);
  const expiresAt = new Date(Date.now() + INVITE_LIFETIME_MS);
  await db.runTransaction(async (transaction) => {
    const childSnapshot = await transaction.get(childRef);
    if (!childSnapshot.exists || childSnapshot.data().parentUid !== uid) throw new HttpsError('not-found', 'No encontramos ese perfil en tu cuenta.');
    const child = childSnapshot.data();
    const childAge = ageFromBirthDate(child.birthDate);
    if (child.status !== 'pending' || childAge === null || childAge >= 18) {
      throw new HttpsError('failed-precondition', 'Este perfil ya está vinculado o no requiere invitación de menor.');
    }
    if (child.activeInviteHash) {
      const previousInviteRef = db.collection('invites').doc(child.activeInviteHash);
      const previousInvite = await transaction.get(previousInviteRef);
      if (previousInvite.exists && !previousInvite.data().usedAt) {
        transaction.update(previousInviteRef, { revokedAt: admin.firestore.FieldValue.serverTimestamp() });
      }
    }
    transaction.set(inviteRef, {
      parentUid: uid,
      childId,
      expiresAt: admin.firestore.Timestamp.fromDate(expiresAt),
      usedAt: null,
      revokedAt: null,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });
    transaction.update(childRef, { activeInviteHash: inviteHash });
  });
  const child = (await childRef.get()).data();
  return { childId, name: child.name, email: child.email, code, expiresAt: expiresAt.toISOString() };
});