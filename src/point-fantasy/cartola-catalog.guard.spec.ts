import { assertCartolaCatalog } from './cartola-catalog.guard';

describe('Cartola catalog isolation', () => {
  it.each([undefined, 'CARTOLA'])('keeps national catalogs compatible (%s)', async fornecedor => {
    const db = { $queryRaw: jest.fn().mockResolvedValue(fornecedor ? [{ fornecedor }] : []) };
    await expect(assertCartolaCatalog(db as never, 10)).resolves.toBeUndefined();
    expect(db.$queryRaw.mock.calls[0][1]).toBe(10);
  });

  it('rejects API Futebol and propagates connection failures', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValueOnce([{ fornecedor: 'API_FUTEBOL' }])
      .mockRejectedValueOnce(new Error('database unavailable')) };
    await expect(assertCartolaCatalog(db as never, 10)).rejects.toMatchObject({ status: 409 });
    await expect(assertCartolaCatalog(db as never, 10)).rejects.toThrow('database unavailable');
  });
});
