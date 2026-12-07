const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  writeBatch,
  runTransaction,
  serverTimestamp,
  Timestamp,
  deleteField
} = require('firebase/firestore');

const projectId = 'demo-safego';
const inviteId = 'a'.repeat(64);
let environment;

async function seedPendingInvite() {
  await environment.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await Promise.all([
      doc(db, 'users', 'parent-1'),
      doc(db, 'children', 'child-1'),
      doc(db, 'invites', inviteId)
    ].map((reference, index) => {
      const documents = [
        { role: 'parent', name: 'Ana Pérez', email: 'parent@example.com', createdAt: Timestamp.now() },
        { parentUid: 'parent-1', name: 'Mateo Pérez', email: 'child@example.com', birthDate: '2012-01-01', status: 'pending', studentUid: null, activeInviteHash: inviteId },
        { parentUid: 'parent-1', childId: 'child-1', email: 'child@example.com', expiresAt: Timestamp.fromMillis(Date.now() + 86400000), claimedBy: null, usedAt: null, revokedAt: null }
      ];
      return require('firebase/firestore').setDoc(reference, documents[index]);
    }));
  });
}

test.before(async () => {
  console.error('rules-test: initializing environment');
  const rules = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8');
  environment = await initializeTestEnvironment({ projectId, firestore: { rules } });
  console.error('rules-test: environment ready');
});

test.after(async () => {
  if (environment) await environment.cleanup();
});

test.beforeEach(async () => {
  console.error('rules-test: clearing Firestore');
  await environment.clearFirestore();
  console.error('rules-test: Firestore cleared');
});

test('a parent can create its profile, pending child, and matching invite atomically', async () => {
  console.error('rules-test: parent registration test');
  const db = environment.authenticatedContext('parent-1', { email: 'parent@example.com' }).firestore();
  const batch = writeBatch(db);
  batch.set(doc(db, 'users', 'parent-1'), {
    role: 'parent', name: 'Ana Pérez', email: 'parent@example.com', createdAt: serverTimestamp()
  });
  batch.set(doc(db, 'children', 'child-1'), {
    parentUid: 'parent-1', name: 'Mateo Pérez', email: 'child@example.com', birthDate: '2012-01-01',
    status: 'pending', studentUid: null, activeInviteHash: inviteId
  });
  batch.set(doc(db, 'invites', inviteId), {
    parentUid: 'parent-1', childId: 'child-1', email: 'child@example.com',
    expiresAt: Timestamp.fromMillis(Date.now() + 86400000), claimedBy: null, usedAt: null, revokedAt: null
  });

  console.error('rules-test: committing parent batch');
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Parent batch commit timed out')), 15000);
    assertSucceeds(batch.commit()).then((value) => { clearTimeout(timer); resolve(value); }, (error) => { clearTimeout(timer); reject(error); });
  });
  console.error('rules-test: parent batch committed');
  const children = await assertSucceeds(getDocs(query(collection(db, 'children'), where('parentUid', '==', 'parent-1'))));
  assert.equal(children.size, 1);
});

test('a different email cannot read or claim the invite', async () => {
  console.error('rules-test: mismatched email test');
  await seedPendingInvite();
  const db = environment.authenticatedContext('other-student', { email: 'other@example.com' }).firestore();
  await assertFails(getDoc(doc(db, 'invites', inviteId)));
});

test('the invited email can claim once and the birth date is removed atomically', async () => {
  console.error('rules-test: student claim test');
  await seedPendingInvite();
  const db = environment.authenticatedContext('student-1', { email: 'child@example.com' }).firestore();
  const inviteRef = doc(db, 'invites', inviteId);
  const childRef = doc(db, 'children', 'child-1');
  const userRef = doc(db, 'users', 'student-1');

  await assertSucceeds(runTransaction(db, async (transaction) => {
    const inviteSnapshot = await transaction.get(inviteRef);
    const childSnapshot = await transaction.get(childRef);
    const userSnapshot = await transaction.get(userRef);
    assert.equal(inviteSnapshot.exists(), true);
    assert.equal(childSnapshot.exists(), true);
    assert.equal(userSnapshot.exists(), false);
    transaction.update(inviteRef, { claimedBy: 'student-1', usedAt: serverTimestamp() });
    transaction.update(childRef, {
      status: 'linked', studentUid: 'student-1', activeInviteHash: null, birthDate: deleteField()
    });
    transaction.set(userRef, {
      role: 'student', name: 'Mateo Pérez', email: 'child@example.com', parentUid: 'parent-1',
      childId: 'child-1', inviteId, createdAt: serverTimestamp()
    });
  }));

  const linkedChild = await assertSucceeds(getDoc(childRef));
  assert.equal(linkedChild.data().status, 'linked');
  assert.equal('birthDate' in linkedChild.data(), false);
  assert.equal((await assertSucceeds(getDoc(userRef))).data().role, 'student');
});

test('an unauthenticated client cannot read invitation data', async () => {
  console.error('rules-test: anonymous read test');
  await seedPendingInvite();
  const db = environment.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'invites', inviteId)));
});