import { CorrelationIdMiddleware, CORRELATION_ID_HEADER } from './correlation-id.middleware';
import { Request, Response } from 'express';

describe('CorrelationIdMiddleware', () => {
  let middleware: CorrelationIdMiddleware;

  beforeEach(() => {
    middleware = new CorrelationIdMiddleware();
  });

  it('should generate correlation ID if not present', () => {
    const req = { headers: {} } as Request;
    const res = {
      setHeader: jest.fn(),
    } as unknown as Response;
    const next = jest.fn();

    middleware.use(req, res, next);

    expect(req.headers[CORRELATION_ID_HEADER]).toBeDefined();
    expect(res.setHeader).toHaveBeenCalledWith(CORRELATION_ID_HEADER, expect.any(String));
    expect(next).toHaveBeenCalled();
  });

  it('should preserve existing correlation ID', () => {
    const existingId = 'existing-correlation-id';
    const req = { headers: { [CORRELATION_ID_HEADER]: existingId } } as unknown as Request;
    const res = {
      setHeader: jest.fn(),
    } as unknown as Response;
    const next = jest.fn();

    middleware.use(req, res, next);

    expect(req.headers[CORRELATION_ID_HEADER]).toBe(existingId);
    expect(res.setHeader).toHaveBeenCalledWith(CORRELATION_ID_HEADER, existingId);
  });
});
