import { describe, expect, it } from 'vitest';
import { toQuery } from '../src/api/client';
import { registerRules, requestRules, validate } from '../src/utils/validation';
import { availableActions } from '../src/utils/workflow';

const details = (status, extra = {}) => ({ request: { status, requesterId: 2, assignedTechnicianId: 5 }, feedback: null, ...extra });

describe('availableActions', () => {
  const owner = { id: 2, role: 'REQUESTER' };
  const technician = { id: 5, role: 'TECHNICIAN' };
  const dispatcher = { id: 1, role: 'DISPATCHER' };

  it('gives the owner the right step for every status', () => {
    expect(availableActions(owner, details('OPEN'))).toEqual(['edit', 'cancel']);
    expect(availableActions(owner, details('IN_PROGRESS'))).toEqual([]);
    expect(availableActions(owner, details('RESOLVED'))).toEqual(['close', 'reopen']);
    expect(availableActions(owner, details('CLOSED'))).toEqual(['feedback']);
    expect(availableActions(owner, details('CLOSED', { feedback: { rating: 5 } }))).toEqual([]);
  });

  it('gives work steps only to the assigned technician, and assigning only to the dispatcher', () => {
    expect(availableActions(technician, details('ASSIGNED'))).toEqual(['start']);
    expect(availableActions(technician, details('IN_PROGRESS'))).toEqual(['resolve']);
    expect(availableActions({ id: 6, role: 'TECHNICIAN' }, details('ASSIGNED'))).toEqual([]);
    expect(availableActions(dispatcher, details('OPEN'))).toEqual(['assign']);
    expect(availableActions(dispatcher, details('RESOLVED'))).toEqual([]);
  });
});

describe('validate', () => {
  it('reports only the wrong fields and ignores surrounding spaces', () => {
    const errors = validate(requestRules, { title: '  abc  ', description: 'x'.repeat(20), categoryId: '3', building: 'Block A', room: '' });
    expect(Object.keys(errors)).toEqual(['title', 'room']);
    expect(errors.title).toBe('Use 5-100 characters (now 3).');
  });

  it('needs a letter and a number in a new password', () => {
    expect(registerRules.password('onlyletters')).toBeTruthy();
    expect(registerRules.password('Campus2026')).toBeUndefined();
  });
});

it('toQuery leaves out empty values', () => {
  expect(toQuery({ q: 'a b', status: '', page: 2, limit: undefined })).toBe('?q=a+b&page=2');
  expect(toQuery({})).toBe('');
});
