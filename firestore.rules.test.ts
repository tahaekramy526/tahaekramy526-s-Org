import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('Firestore rules enforce default-deny catch-all and rules_version 2', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;/);
});

test('Firestore rules enforce email verification and owner isolation', () => {
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isOwner\(userId\)\s*\{\s*return isVerified\(\) && request\.auth\.uid == userId;/);
});

test('Firestore rules isolate private user data from admins', () => {
  const userSubcollections = [
    'habits', 'habitLogs', 'habitCategories', 'tasks', 'goals',
    'dailyReviews', 'notes', 'challenges', 'rewards', 'pointsLedger',
    'notifications', 'pushSubscriptions',
  ];
  for (const col of userSubcollections) {
    const matchRegex = new RegExp(`match /${col}/\\{[^}]+\\}[\\s\\S]*?allow get: if[^;]*isOwner\\(userId\\)`);
    assert.match(rules, matchRegex, `Collection ${col} must enforce isOwner(userId)`);
  }
  const notesBlock = rules.match(/match \/notes\/\{noteId\} \{[\s\S]*?\n      \}/)?.[0] ?? '';
  const goalsBlock = rules.match(/match \/goals\/\{goalId\} \{[\s\S]*?\n      \}/)?.[0] ?? '';
  assert.ok(notesBlock.length > 0 && goalsBlock.length > 0);
  assert.doesNotMatch(notesBlock, /isAdmin\(\)/);
  assert.doesNotMatch(goalsBlock, /isAdmin\(\)/);
});

test('Firestore rules prevent client privilege escalation in /admins and /users', () => {
  assert.match(rules, /match \/admins\/\{userId\}[\s\S]*?allow write:\s*if false;/);
  assert.match(rules, /data\.role == 'user'/);
  assert.match(rules, /incoming\(\)\.role == existing\(\)\.role/);
});

test('Every blueprint collection has a corresponding match block in firestore.rules', () => {
  const paths = Object.keys(blueprint.firestore);
  for (const path of paths) {
    const segment = path.split('/')[1];
    assert.ok(rules.includes(segment), `Rules must cover collection segment: ${segment}`);
  }
});
