import { removeModel } from '.';
import { Error as err, Success } from '../../../../shared';
import { pool } from '../../../../config';
import { isDefault } from '../../../../functions';

const connection = {
  beginTransaction: jest.fn(),
  query: jest.fn(),
  commit: jest.fn(),
  rollback: jest.fn(() => Promise.resolve()),
  release: jest.fn(),
};

jest.mock('../../../../config', () => ({
  pool: { getConnection: jest.fn() },
}));

jest.mock('../../../../functions', () => ({
  isDefault: jest.fn(),
}));

describe('removeModel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (pool.getConnection as jest.Mock).mockResolvedValue(connection);
    (isDefault as jest.Mock).mockResolvedValue({ data: false });
  });

  it('should return an error if Id is not provided or is not a number', async () => {
    const result = await removeModel(undefined);
    expect(result).toEqual({ data: false, message: err.m014 });
  });

  it('should return an error if Id is a default record', async () => {
    (isDefault as jest.Mock).mockResolvedValue({ data: true });
    const result = await removeModel(1);
    expect(result).toEqual({ data: false, message: err.m017 });
    expect(pool.getConnection).not.toHaveBeenCalled();
  });

  it('deletes the word parts and the term in one transaction', async () => {
    connection.query.mockResolvedValueOnce([{ affectedRows: 3 }]).mockResolvedValueOnce([{ affectedRows: 1 }]);
    const result = await removeModel(500);
    expect(result).toEqual({ data: true, message: Success.m003 });
    expect(connection.query).toHaveBeenNthCalledWith(1, 'DELETE FROM termline WHERE TermId = ?', [500]);
    expect(connection.query).toHaveBeenNthCalledWith(2, 'DELETE FROM term WHERE Id = ?', [500]);
    expect(connection.commit).toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalled();
  });

  it('rolls back when the term does not exist', async () => {
    connection.query.mockResolvedValueOnce([{ affectedRows: 0 }]).mockResolvedValueOnce([{ affectedRows: 0 }]);
    const result = await removeModel(9999);
    expect(result).toEqual({ data: false, message: err.m014 });
    expect(connection.rollback).toHaveBeenCalled();
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it('rolls back and returns the general error when a query fails', async () => {
    connection.query.mockRejectedValueOnce(new Error('Connection failed'));
    const result = await removeModel(1);
    expect(result).toEqual({ data: false, message: err.m001 });
    expect(connection.rollback).toHaveBeenCalled();
    expect(connection.release).toHaveBeenCalled();
  });

  it('should handle exceptions from the default check', async () => {
    (isDefault as jest.Mock).mockImplementation(() => { throw new Error('Connection failed'); });
    const result = await removeModel(1);
    expect(result).toEqual({ data: false, message: err.m001 });
  });
});
