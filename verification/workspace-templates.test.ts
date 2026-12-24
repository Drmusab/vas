import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand, seedCatalog, isCalendarDay } from '../src/lib/workspaces/catalog.ts';
import { workspaceTemplates, findTemplate, addDays } from '../src/lib/workspaces/templates.ts';

test('template creates workspace with defaults and starter projects', () => {
  const result = applyCommand(seedCatalog(), {
    type: 'createWorkspace',
    name: 'قناة تعليمية',
    niche: '',
    templateId: 'edu-youtube',
    today: '2026-12-24',
  });
  const ws = result.state.workspaces.find(
    (w) => w.workspaceId === result.createdWorkspace!.workspaceId,
  )!;
  assert.equal(ws.templateId, 'edu-youtube');
  assert.equal(ws.tone, 'teal'); // لون القالب
  assert.equal(ws.niche, 'Education & Tutorials'); // مجال افتراضي
  const projects = result.state.projects.filter((p) => p.workspaceId === ws.workspaceId);
  assert.equal(projects.length, 2); // مشروعا البداية
  assert.ok(projects.every((p) => p.status === 'Draft'));
  assert.ok(isCalendarDay(projects[0].milestones[0].date));
});

test('milestone dates are deterministic offsets from today', () => {
  assert.equal(addDays('2026-12-24', 10), '2027-01-03');
});

test('unknown template is rejected', () => {
  assert.throws(
    () =>
      applyCommand(seedCatalog(), {
        type: 'createWorkspace',
        name: 'X',
        niche: 'Y',
        templateId: 'nope',
      }),
    /Unknown workspace template/,
  );
});

test('blank workspace flow is unchanged', () => {
  const result = applyCommand(seedCatalog(), {
    type: 'createWorkspace',
    name: 'مساحة عادية',
    niche: 'مجال',
  });
  const ws = result.state.workspaces.find(
    (w) => w.workspaceId === result.createdWorkspace!.workspaceId,
  )!;
  assert.equal(ws.templateId, undefined);
  assert.equal(result.createdProject, undefined);
});

test('every template ships valid data', () => {
  for (const t of workspaceTemplates) {
    assert.ok(findTemplate(t.templateId));
    assert.ok(t.projects.length > 0);
  }
});
