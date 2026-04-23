import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../prisma/prisma.service';

describe('HealthController', () => {
  let controller: HealthController;
  let prismaService: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
          },
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
    prismaService = module.get<PrismaService>(PrismaService);
  });

  describe('health', () => {
    it('should return status ok', async () => {
      const result = await controller.health();
      expect(result).toHaveProperty('status', 'ok');
      expect(result).toHaveProperty('service', 'authentisign-api');
      expect(result).toHaveProperty('timestamp');
    });
  });

  describe('readiness', () => {
    it('should return ready when database is connected', async () => {
      const result = await controller.readiness();
      expect(result).toHaveProperty('status', 'ready');
      expect(result).toHaveProperty('database', 'connected');
    });

    it('should return not_ready when database is disconnected', async () => {
      jest.spyOn(prismaService, '$queryRaw').mockRejectedValue(new Error('Connection refused'));
      const result = await controller.readiness();
      expect(result).toHaveProperty('status', 'not_ready');
      expect(result).toHaveProperty('database', 'disconnected');
    });
  });
});
