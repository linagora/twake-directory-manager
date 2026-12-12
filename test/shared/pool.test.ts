import { expect } from 'chai';

import { mapLimit } from '../../src/shared/pool';

const later = (ms = 2): Promise<void> =>
  new Promise(resolve => setTimeout(resolve, ms));

describe('shared/pool', () => {
  it('should keep the order of the answers whatever the order they come in', async () => {
    const answers = await mapLimit([30, 1, 15, 2], 3, async ms => {
      await later(ms);
      return ms * 2;
    });
    expect(answers).to.deep.equal([60, 2, 30, 4]);
  });

  it('should never run more than the limit at once, and use it', async () => {
    let running = 0;
    let most = 0;
    await mapLimit(
      Array.from({ length: 20 }, (_, i) => i),
      5,
      async () => {
        most = Math.max(most, ++running);
        await later();
        running--;
      }
    );
    expect(most).to.equal(5);
  });

  it('should reject the whole when a task rejects', async () => {
    let failure: unknown;
    try {
      await mapLimit([1, 2, 3], 2, async item => {
        if (item === 2) throw new Error('refused');
        return item;
      });
    } catch (err) {
      failure = err;
    }
    expect(failure).to.have.property('message', 'refused');
  });

  it('should answer nothing for nothing', async () => {
    expect(await mapLimit([], 5, async () => 1)).to.deep.equal([]);
  });
});
