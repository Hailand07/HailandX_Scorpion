import { describe, expect, it } from 'vitest';
import { newMissionIds } from './device';

describe('alerte des nouvelles missions (§73)', () => {
  it('la première liste ne sonne pas ; une mission apparue ensuite, oui ; une mission déjà vue, non', () => {
    let r = newMissionIds(null, ['a', 'b']);
    expect(r.fresh).toEqual([]);
    r = newMissionIds(r.seen, ['a', 'c']);
    expect(r.fresh).toEqual(['c']);
    r = newMissionIds(r.seen, ['b', 'c']);
    expect(r.fresh).toEqual([]);
  });
});
